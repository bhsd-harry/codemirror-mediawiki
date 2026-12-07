/**
 * @author pastakhov, MusikAnimal, Bhsd and others
 * @license GPL-2.0-or-later
 * @see https://gerrit.wikimedia.org/g/mediawiki/extensions/CodeMirror
 */
/* eslint-disable unicorn/prefer-simple-condition-first */
/* oxlint-disable @typescript-eslint/class-methods-use-this */
import {Tag} from '@lezer/highlight';
import {getRegex} from '@bhsd/common';
import {decodeHTML} from '@bhsd/browser';
import {otherParserFunctions} from '@bhsd/cm-util';
import {autocompleteNamespaces} from './constants.js';
import {htmlTags, voidHtmlTags, selfClosingTags, tokenTable, tokens} from './config.js';
import {MediaWikiData} from './data.js';
import {jsonBasic, jsonc} from './json.js';
import {math} from './math.js';
import {lilypond} from './lilypond.js';
import type {MwConfig as MwConfigBase} from '@bhsd/cm-util';
import type {EditorState} from '@codemirror/state';
import type {StreamParser, StringStream as StringStreamBase} from '@codemirror/language';
import type {CloseBracketConfig} from '@codemirror/autocomplete';
import type {SyntaxNode} from '@lezer/common';
import type {TagName} from './config.js';

export type Style = string | [string];
declare type Tokenizer<T = Style> = ((stream: StringStream, state: State) => T) & {args?: unknown[]};
export type NestCount = 'nTemplate' | 'nExt' | 'nVar' | 'nLink' | 'nExtLink';
declare interface Nesting extends Record<NestCount, number> {
	extName: string | false;
	extState: object | false;
}
export interface State extends Nesting {
	readonly stack: Tokenizer[];
	readonly inHtmlTag: string[];
	readonly dt: Partial<Nesting> & {n: number, html: number};
	readonly data: MediaWikiData;
	tokenize: Tokenizer;
	extMode: StreamParser<object> | boolean;
	lbrack: boolean | undefined;
	bold: boolean;
	italic: boolean;
	sof: boolean;
	redirect: {colon: boolean} | false;
	imgLink: boolean;
	section: number;
}
declare type ExtState = Omit<State, 'dt'> & Partial<Pick<State, 'dt'>>;
export interface StringStream extends StringStreamBase {
	match(pattern: string, consume?: boolean, caseInsensitive?: boolean): true | null;
	match(pattern: RegExp, consume?: boolean): RegExpMatchArray | null;
}

export type CompletionSectionName = 'Required' | 'Suggested' | 'Optional' | 'Deprecated';
declare type ParamSuggestion = [string[], string, string, CompletionSectionName];
export type ApiSuggestions<T = ParamSuggestion> = T[] & {description?: string};
export type LinkSuggestion = [string, number, (string | [string] | undefined)?];
export type TitleParser = (state: EditorState, node: SyntaxNode) => {
	page: string | undefined;
	contentmodel?: string;
	range?: [number, number];
} | undefined;

/**
 * 获取维基链接建议
 * @param search 搜索字符串，开头不包含` `
 * @param subpage 是否为子页面
 * @param namespace 命名空间
 * @param contentmodel 内容模型
 */
export type ApiSuggest<T = ParamSuggestion> = (
	search: string,
	subpage?: boolean,
	namespace?: number,
	contentmodel?: string,
) => ApiSuggestions<T> | Promise<ApiSuggestions<T>>;

export interface MwConfig extends MwConfigBase {
	nsid: Record<string, number>;
	variants?: string[];
	permittedHtmlTags?: string[];
	implicitlyClosedHtmlTags?: string[];
	articlePath?: string;
	templateStylesDefaultNamespace?: number;
	linkSuggest?: ApiSuggest<LinkSuggestion>;
	paramSuggest?: ApiSuggest;
	titleParser?: TitleParser;
	// oxlint-disable-next-line @typescript-eslint/method-signature-style
	templateSignature?: (templateName: string | null, parameterName: string) => string | undefined;
}

/**
 * 比较两个嵌套状态是否相同
 * @param a
 * @param b
 * @param shallow 是否浅比较
 */
const cmpNesting = (a: Partial<Nesting>, b: Nesting, shallow?: boolean): boolean =>
	a.nTemplate === b.nTemplate
	&& a.nExt === b.nExt
	&& a.nVar === b.nVar
	&& a.nLink === b.nLink
	&& a.nExtLink === b.nExtLink
	&& a.extName === b.extName
	&& (shallow || a.extName !== 'mediawiki' || cmpNesting(a.extState as Partial<Nesting>, b.extState as Nesting));

/**
 * 浅复制嵌套状态
 * @param a
 * @param b
 */
const copyNesting = (a: Partial<Nesting>, b: Nesting): void => {
	a.nTemplate = b.nTemplate;
	a.nExt = b.nExt;
	a.nVar = b.nVar;
	a.nLink = b.nLink;
	a.nExtLink = b.nExtLink;
	a.extName = b.extName;
};

const simpleToken: Tokenizer<string> = (stream, state): string => {
	const style = state.tokenize(stream, state);
	return Array.isArray(style) ? style[0] : style;
};

const startState = (tokenize: Tokenizer, tags: string[], urlProtocols: RegExp, sof = false): State => ({
	tokenize,
	stack: [],
	inHtmlTag: [],
	extName: false,
	extMode: false,
	extState: false,
	nTemplate: 0,
	nExt: 0,
	nVar: 0,
	nLink: 0,
	nExtLink: 0,
	lbrack: false,
	bold: false,
	italic: false,
	dt: {n: 0, html: 0},
	sof,
	redirect: false,
	imgLink: false,
	section: 0,
	data: new MediaWikiData(tags, `(${urlProtocols.source.slice(4)}`),
});

/**
 * 复制 StreamParser 状态
 * @param state
 */
const copyState = (state: State): State => {
	const result = {...state};
	for (const key in result) {
		const val = result[key as keyof State];
		if (Array.isArray(val)) {
			// @ts-expect-error initial value
			result[key] = [...val];
		} else if (key === 'extState') {
			const {extName, extMode} = state,
				f = extName && typeof extMode !== 'boolean' && extMode.copyState?.bind(extMode) || copyState;
			result[key] = f(val as State);
		} else if (key !== 'data' && key !== 'extMode' && val && typeof val === 'object') {
			// @ts-expect-error initial value
			result[key] = {...val}; // eslint-disable-line @typescript-eslint/no-misused-spread
		}
	}
	return result;
};

/**
 * 判断字符串是否为 HTML 实体
 * @param str 字符串
 */
const isHtmlEntity = (str: string): boolean =>
	typeof document !== 'object' || str.startsWith('#') || [...decodeHTML(`&${str}`)].length === 1;

/**
 * 更新内部 Tokenizer
 * @param state
 * @param tokenizers
 */
const chain = (state: State, ...tokenizers: Tokenizer[]): void => {
	state.stack.unshift(...tokenizers.slice(1), state.tokenize);
	state.tokenize = tokenizers[0]!;
};

/**
 * 更新内部 Tokenizer
 * @param state
 */
const pop = (state: State): void => {
	state.tokenize = state.stack.shift()!;
};

/**
 * 是否为行首语法
 * @param stream
 * @param table 是否允许表格
 * @param file 是否为文件
 * @test
 */
export const isSolSyntax = (stream: StringStream, table?: boolean, file?: boolean): unknown =>
	stream.sol() && (
		table && stream.match(/^\s*(?::+\s*)?\{\|/u, false)
		|| stream.match(/^(?:-{4}|=)/u, false)
		|| !file && /[*#;:]/u.test(stream.peek() || '')
	);

/**
 * 获取负向先行断言
 * @param chars
 * @param comment 是否仅排除注释
 * @test
 */
export const lookahead = (chars: string, comment?: boolean | State): string => {
	const table = {
		"'": "'(?!')",
		'{': String.raw`\{(?!\{)`,
		'}': String.raw`\}(?!\})`,
		'<': comment ? '<(?!!--)' : '<(?!!--|/?[a-z])',
		'~': '~~?(?!~)',
		_: '_(?!_)',
		'＿': '＿(?!＿)',
		'[': String.raw`\[(?!\[)`,
		']': String.raw`\](?!\])`,
		'/': '/(?!>)',
		'-': String.raw`-(?!\{(?!\{))`,
	};
	if (typeof comment === 'object') {
		const {tags} = comment.data;
		table['<'] = String.raw`<(?!!--${tags.includes('onlyinclude') ? '|onlyinclude>' : ''}|(?:${
			tags.filter(tag => tag !== 'onlyinclude').join('|')
		})(?:[\s/>]|$))`;
	}
	return [...chars].map(ch => table[ch as keyof typeof table]).join('|');
};

/**
 * 是否需要检查冒号
 * @param state
 */
const needColon = (state: State): boolean => {
	const {dt, bold, italic} = state;
	return Boolean(dt.n) && dt.html === 0 && !bold && !italic && cmpNesting(dt, state, true);
};

/**
 * 获取外部链接正则表达式，注意`&lt;`和`&gt;`大小写敏感
 * @param punctuations 标点符号
 */
const getUrlRegex = (punctuations = ''): string => {
	const chars = "~{'";
	return String.raw`[^&${chars}\p{Zs}[\]<>"${punctuations}]|&(?![lg]t;)|${lookahead(chars)}`;
};

/**
 * 获取标点符号
 * @param lpar 是否包含左括号
 */
const getPunctuations = (lpar?: boolean): string => String.raw`.,;:!?\\${lpar ? '' : ')'}`;

const getTokenizer = <T = Style>(
	method: (...args: any[]) => Tokenizer<T>,
	context: ClassMethodDecoratorContext | ClassGetterDecoratorContext,
) =>
	function(this: MediaWiki, ...args: any[]): Tokenizer<T> {
		const tokenizer = method.apply(this, args);
		Object.defineProperty(tokenizer, 'name', {value: context.name});
		tokenizer.args = args;
		return tokenizer;
	};

const makeFullStyle = (style: Style, state: ExtState): string => (
	typeof style === 'string'
		? style
		: `${style[0]} ${state.bold || state.dt?.n ? tokens.strong : ''} ${state.italic ? tokens.em : ''}`
).trim().replaceAll(/\s{2,}/gu, ' ') || ' ';

/**
 * @ignore
 * @test
 */
export const makeLocalStyle = (style: string, state: ExtState, endGround?: NestCount): string => {
	const {nTemplate, nExt, nLink, nExtLink, dt, section} = state;
	let ground = '';
	switch (nTemplate) {
		case 0:
			break;
		case 1:
			ground += '-template';
			break;
		case 2:
			ground += '-template2';
			break;
		default:
			ground += '-template3';
			break;
	}
	switch (nExt) {
		case 0:
			break;
		case 1:
			ground += '-ext';
			break;
		case 2:
			ground += '-ext2';
			break;
		default:
			ground += '-ext3';
			break;
	}
	if (nLink || nExtLink) {
		ground += '-link';
	}
	if (endGround) {
		state[endGround]--;
		if (dt?.n && state[endGround] < dt[endGround]!) {
			dt.n = 0;
		}
	}
	return (ground && `mw${ground}-ground `) + style + (section ? ` mw-section--${section}` : '');
};

const makeLocalTagStyle = (tag: TagName, state: State, endGround?: NestCount): string =>
	makeLocalStyle(tokens[tag], state, endGround);

const makeStyle = (style: string, state: ExtState, endGround?: NestCount): [string] =>
	[makeLocalStyle(style, state, endGround)];

const makeTagStyle = (tag: TagName, state: State, endGround?: NestCount): [string] =>
	makeStyle(tokens[tag], state, endGround);

const getTagStyle = (tag: string): string => Object.hasOwn(tokens, tag) ? tokens[tag as TagName] : tag;

/**
 * Remembers position and status for rollbacking.
 * It is needed for changing from bold to italic with apostrophes before it, if required.
 *
 * @see https://phabricator.wikimedia.org/T108455
 * @param stream
 * @param state
 */
const prepareItalicForCorrection = (stream: StringStream, state: State): void => {
	// See Parser::doQuotes() in MediaWiki Core, it works similarly.
	// firstSingleLetterWord has maximum priority
	// firstMultiLetterWord has medium priority
	// firstSpace has low priority
	const end = stream.pos,
		str = stream.string.slice(0, end - 3),
		x1 = str.slice(-1),
		x2 = str.slice(-2, -1),
		{data} = state;
	// firstSingleLetterWord always is undefined here
	if (x1 === ' ') {
		if (data.firstMultiLetterWord || data.firstSpace) {
			return;
		}
		data.firstSpace = end;
	} else if (x2 === ' ') {
		data.firstSingleLetterWord = end;
	} else if (data.firstMultiLetterWord) {
		return;
	} else {
		data.firstMultiLetterWord = end;
	}
	data.mark = end;
};

/**
 * 获取`|`的正则表达式
 * @param isTemplate 是否在模板中
 */
const getPipe = (isTemplate: boolean): string =>
	String.raw`(?:${isTemplate ? '' : String.raw`\||`}\{(?:\{\s*|\s*\()!\s*\}\})`;

/**
 * 计算标签属性的引号
 * @param stream StringStream
 */
const getQuote = (stream: StringStream): string => {
	const peek = stream.peek();
	return peek === "'" || peek === '"' ? peek.repeat(2) : '';
};

/**
 * 是否需要模板参数的等号
 * @param t Tokenizer
 */
const getEqual = (t: Tokenizer): string => t.name === 'inTemplateArgument' && t.args![0] ? '=' : '';

/**
 * 转义字符类中的特殊字符
 * @param chars 字符类
 */
const escapeCharClass = (chars: string): string => chars.replaceAll(/[\]-]/gu, String.raw`\$&`);

/**
 * 判断样式是否包含指定字符串
 * @param style 样式
 * @param str 字符串
 */
const contains = (style: Style, str: string): boolean => typeof style === 'string' && style.includes(str);

/**
 * 下一个字符是否为空白字符
 * @param stream StringStream
 * @param sol 是否在行首
 */
const peekSpace = (stream: StringStream, sol?: boolean): boolean => {
	if (sol && stream.sol()) {
		return true;
	}
	const peek = stream.peek();
	return Boolean(peek && !peek.trim());
};

const syntaxHighlight = new Set(['syntaxhighlight', 'source', 'pre', 'score']),
	pageFunctions = new Map<string | undefined, number>([
		['raw', 10],
		['msg', 10],
		['filepath', 6],
		['localurl', 0],
		['localurle', 0],
		['fullurl', 0],
		['fullurle', 0],
		['canonicalurl', 0],
		['canonicalurle', 0],
		['pageid', 0],
		['int', 8],
		['msgnw', 10],
		['special', -1],
		['speciale', -1],
		['ifexist', 0],
		['titleparts', 0],
		['lst', 0],
		['lstx', 0],
		['lsth', 0],
	]),
	pageVariables = new Set<string | undefined>([
		'pagesize',
		'cascadingsources',
		'revisionid',
		'revisionday',
		'revisionday2',
		'revisionmonth',
		'revisionmonth1',
		'revisionyear',
		'revisiontimestamp',
		'revisionuser',
		'fullpagename',
		'fullpagenamee',
		'pagename',
		'pagenamee',
		'basepagename',
		'basepagenamee',
		'rootpagename',
		'rootpagenamee',
		'subpagename',
		'subpagenamee',
		'subjectpagename',
		'subjectpagenamee',
		'talkpagename',
		'talkpagenamee',
		'namespace',
		'namespacee',
		'subjectspace',
		'subjectspacee',
		'talkspace',
		'talkspacee',
		'namespacenumber',
	]),
	substs = new Set(['subst', 'safesubst']),
	extLinkChars = "[{'<-",
	tableDefinitionChars = '{<',
	tableCellChars = "'<~_＿{-",
	htmlAttrChars = '{/',
	tableDefinitionLookAhead = lookahead(tableDefinitionChars),
	htmlAttrLookAhead = lookahead(htmlAttrChars),
	tableCellLookAhead = lookahead(tableCellChars),
	argumentLookAhead = lookahead("}{<~'_＿-"),
	headerRegex = new RegExp(String.raw`^(?:[^&[<{~'\-]|${lookahead("<{~'-")})+`, 'iu'),
	templateRegex = new RegExp(`^(?:[^|{}<]|${lookahead('{}<', true)})+`, 'u'),
	argumentRegex = new RegExp(String.raw`^(?:[^|[&:}{<~'_＿\-]|${argumentLookAhead})+`, 'iu'),
	styleRegex = new RegExp(String.raw`^(?:[^|[&}{<~'_＿\-]|${argumentLookAhead})+`, 'iu'),
	wikiRegex = new RegExp(String.raw`^(?:[^&:'{[<~_＿\-]|${lookahead("'{[<~_＿-")})+`, 'iu'),
	tableDefinitionRegex = new RegExp(`^(?:[^&={<]|${tableDefinitionLookAhead})+`, 'iu'),
	tableCellRegex = /^\s*(?:[|!]|\{\{\s*![!)\-+]?\s*\}\})/u,
	freeRegex = [false, true].map(lpar => {
		const punctuations = getPunctuations(lpar),
			source = getUrlRegex(punctuations);
		return new RegExp(`^(?:${source}|[${punctuations}]+(?=${source}))*`, 'u');
	}) as [RegExp, RegExp],
	indentedTableRegex = [false, true].map(
		isTemplate => new RegExp(String.raw`^:*\s*(?=\{${getPipe(isTemplate)})`, 'u'),
	) as [RegExp, RegExp],
	tableRegex = [false, true]
		.map(isTemplate => new RegExp(String.raw`^${getPipe(isTemplate)}\s*`, 'u')) as [RegExp, RegExp],
	spacedTableRegex = [false, true].map(
		isTemplate => new RegExp(String.raw`^\s*(:+\s*)?(?=\{${getPipe(isTemplate)})`, 'u'),
	) as [RegExp, RegExp],
	linkTextRegex = [false, true].map(file => {
		const chars = `]'{<${file ? '~' : '['}-`;
		return new RegExp(
			`^(?:[^&${file ? '[|' : ''}${escapeCharClass(chars)}]|${lookahead(chars)})+`,
			'iu',
		);
	}) as [RegExp, RegExp],
	linkErrorRegex = [
		new RegExp(`^(?:[<>{}]|%(?:3[ce]|[57][bd])|${lookahead('[]')})+`, 'iu'),
		new RegExp(String.raw`^(?:\}|${lookahead('[]{')})+`, 'u'),
		new RegExp(`^(?:[>}]|%(?:3[ce]|[57][bd])|${lookahead('[]{<')})+`, 'iu'),
	] as const,
	tableDefinitionValueRegex = ['', '='].map(equal => new RegExp(
		String.raw`^(?:[^\s&${tableDefinitionChars}${equal}]|${tableDefinitionLookAhead})+`,
		'iu',
	)) as [RegExp, RegExp],
	variableRegex = [false, true].map(
		isDefault => new RegExp(String.raw`^(?:[^|{}<${isDefault ? String.raw`[&~'_＿:\-` : ''}]|\}(?!\}\})|${
			isDefault ? tableCellLookAhead : lookahead(tableDefinitionChars, true)
		})+`, 'iu'),
	) as [RegExp, RegExp],
	parserFunctionRegex = ['', '[&', '[&:'].map(s => getRegex(
		chars => new RegExp(`^(?:[^|${s}${escapeCharClass(chars)}]|${lookahead(chars)})+`, 'iu'),
	)),
	doubleUnderscoreRegex = {
		_: /^[\p{L}\p{N}_]+?__/u,
		'＿': /^[\p{L}\p{N}_＿]+?＿{2}/u,
	},
	pipeTokenizers = new Set(['inTemplateArgument', 'inParserFunctionArgument', 'inVariable']),
	getExtLinkTextRegex = getRegex(pipe => new RegExp(
		String.raw`^(?:[^\]&${pipe}${escapeCharClass(extLinkChars)}]|${lookahead(extLinkChars)})+`,
		'iu',
	)),
	getExtLinkRegex = getRegex(pipe => new RegExp(`^(?:${getUrlRegex(pipe)})+`, 'u')),
	getTableDefinitionRegex = getRegex(s => new RegExp(
		`^(?:[^&${tableDefinitionChars}${s}]|${tableDefinitionLookAhead})+`,
		'iu',
	)),
	getTableCellRegex = getRegex(s => new RegExp(
		`^(?:[^[&${s}${escapeCharClass(tableCellChars)}]|${tableCellLookAhead})+`,
		'iu',
	)),
	getHtmlAttrRegex = getRegex(
		s => new RegExp(`^(?:[^<>&${htmlAttrChars}${s}]|${htmlAttrLookAhead})+`, 'u'),
	),
	getHtmlAttrKeyRegex = getRegex(
		pipe => new RegExp(`^(?:[^<>&={/${pipe}]|${htmlAttrLookAhead})+`, 'u'),
	),
	getExtAttrRegex = getRegex(s => new RegExp(`^(?:[^>/${s}]|${lookahead('/')})+`, 'u')),
	getExtTagCloseRegex = getRegex(
		name => name === 'onlyinclude'
			? /<\/onlyinclude(?:>|$)/u
			: new RegExp(String.raw`</${name}\s*(?:>|$)`, 'iu'),
	),
	getNestedRegex = getRegex(tag => new RegExp(String.raw`^(?:[^<]|<(?!${tag}(?:[\s/>]|$)))+`, 'iu'));

/** Adapted from the original CodeMirror 5 stream parser by Pavel Astakhov */
export class MediaWiki {
	declare readonly config;
	declare readonly permittedHtmlTags;
	declare readonly voidHtmlTags;
	declare readonly urlProtocols;
	declare readonly linkRegex;
	declare readonly fileRegex;
	declare readonly redirectRegex;
	declare readonly img;
	declare readonly imgRegex;
	declare readonly convertRegex;
	declare readonly convertSemicolon;
	declare readonly convertLang;
	declare readonly tags;
	declare readonly hasVariants;
	declare readonly preRegex;
	declare readonly substRegex;

	readonly tokenTable = {...tokenTable};
	readonly hiddenTable: Record<string, Tag> = {};

	constructor(config: MwConfig) {
		const {
			urlProtocols,
			permittedHtmlTags,
			implicitlyClosedHtmlTags,
			tags,
			nsid,
			variants,
			functionSynonyms: [insensitive],
			redirection = ['#REDIRECT'],
			imageKeywords = {},
		} = config;
		this.config = config;
		this.permittedHtmlTags = new Set<string | undefined>([
			...htmlTags,
			...permittedHtmlTags ?? [],
		]);
		this.voidHtmlTags = new Set([
			...voidHtmlTags,
			...implicitlyClosedHtmlTags ?? [],
		]);
		this.urlProtocols = new RegExp(String.raw`^(?:${urlProtocols})(?=[^\p{Zs}[\]<>"])`, 'iu');
		this.linkRegex = new RegExp(String.raw`^\[(?!${urlProtocols})\s*`, 'iu');
		this.fileRegex = new RegExp(
			String.raw`^(?:${
				Object.entries(nsid).filter(([, id]) => id === 6)
					.map(([ns]) => ns.replaceAll(/[ _]/gu, '[ _]+'))
					.join('|')
			})[\s_]*:`,
			'iu',
		);
		this.redirectRegex = new RegExp(
			String.raw`^\s*(?:${redirection.join('|')})(\s*:)?\s*(?=\[\[|$)`,
			'iu',
		);
		this.img = Object.keys(imageKeywords).filter(word => !/\$1./u.test(word));
		const spImgKeys = Object.keys(imageKeywords).filter(word => word.startsWith('$1'));
		this.imgRegex = new RegExp(
			String.raw`^(?:${
				this.img.filter(word => word.endsWith('$1')).map(word => word.slice(0, -2))
					.join('|')
			}|(?:${
				this.img.filter(word => !word.endsWith('$1')).join('|')
			}|(?:(?:\d+x?|\d*x\d+)\s*(?:px)?(?:${
				spImgKeys.filter(word => imageKeywords[word] === 'width').map(word => word.slice(2))
					.join('|')
			}))|\d+\s*(?:${
				spImgKeys.filter(word => imageKeywords[word] !== 'width').map(word => word.slice(2))
					.join('|')
			}))\s*(?=\||\]\]|$))`,
			'u',
		);
		this.tags = [...Object.keys(tags), 'includeonly', 'noinclude', 'onlyinclude'];
		this.convertRegex = new RegExp(
			String.raw`^(?:[^}|;&='{[<~_＿\-]|\}(?!-)|=(?!>)|\[(?!\[|${urlProtocols})|${tableCellLookAhead})+`,
			'iu',
		);
		this.convertSemicolon = variants && new RegExp(
			String.raw`^;\s*(?=(?:[^;]*?=>\s*)?(?:${variants.join('|')})\s*:|(?:$|\}-))`,
			'u',
		);
		this.convertLang = variants
			&& new RegExp(String.raw`^(?:=>\s*)?(?:${variants.join('|')})\s*:`, 'u');
		this.hasVariants = Boolean(variants?.length);
		this.preRegex = [false, true].map(
			begin => new RegExp(String.raw`^(?:[^<&\-]|-${
				this.hasVariants ? String.raw`(?!\{)` : ''
			}|<(?!${begin ? '/' : ''}nowiki>))+`, 'iu'),
		) as [RegExp, RegExp];
		this.substRegex = new RegExp(
			String.raw`^\s*(?:(${
				Object.entries(insensitive).filter(([, v]) => substs.has(v))
					.map(([k]) => k + (k.endsWith('：') ? '' : ':'))
					.join('|')
			})\s*)?`,
			'iu',
		);
		this.registerGroundTokens();
	}

	/**
	 * Dynamically register a token in CodeMirror.
	 * This is solely for use by this.addTag() and CodeMirrorModeMediaWiki.makeLocalStyle().
	 *
	 * @param token
	 * @param hidden Whether the token is not highlighted
	 * @param parent
	 */
	addToken(token: string, hidden = false, parent?: Tag): void {
		this[hidden ? 'hiddenTable' : 'tokenTable'][`mw-${token}`] ??= Tag.define(parent);
	}

	/**
	 * Register the ground tokens. These aren't referenced directly in the StreamParser, nor do
	 * they have a parent Tag, so we don't need them as constants like we do for other tokens.
	 * See makeLocalStyle() for how these tokens are used.
	 */
	registerGroundTokens(): void {
		const grounds = [
			'ext',
			'ext-link',
			'ext2',
			'ext2-link',
			'ext3',
			'ext3-link',
			'link',
			'template-ext',
			'template-ext-link',
			'template-ext2',
			'template-ext2-link',
			'template-ext3',
			'template-ext3-link',
			'template',
			'template-link',
			'template2-ext',
			'template2-ext-link',
			'template2-ext2',
			'template2-ext2-link',
			'template2-ext3',
			'template2-ext3-link',
			'template2',
			'template2-link',
			'template3-ext',
			'template3-ext-link',
			'template3-ext2',
			'template3-ext2-link',
			'template3-ext3',
			'template3-ext3-link',
			'template3',
			'template3-link',
		];
		for (const ground of grounds) {
			this.addToken(`${ground}-ground`);
		}
		for (let i = 1; i < 7; i++) {
			this.addToken(`section--${i}`);
		}
		this.addToken('unknown', true);
		this.addToken('css', true);
		for (const tag of this.tags) {
			this.addToken(`tag-${tag}`, !['nowiki', 'pre', 'ref'].includes(tag));
			if (tag === 'score') {
				this.addToken('tag-score-scheme');
			}
			this.addToken(`ext-${tag}`, true);
		}
		for (const tag of this.permittedHtmlTags) {
			this.addToken(`html-${tag}`, true);
		}
		for (const i in autocompleteNamespaces) {
			if (Number.isSafeInteger(Number(i))) {
				this.addToken(`function-${i}`, true);
			}
		}
	}

	@getTokenizer<string>
	inChars({length}: string, tag: TagName): Tokenizer<string> {
		return (stream, state) => {
			stream.pos += length;
			pop(state);
			return makeLocalTagStyle(tag, state);
		};
	}

	@getTokenizer<string>
	inStr(str: string, tag: string | false, errorTag = 'error'): Tokenizer<string> {
		tag &&= getTagStyle(tag);
		errorTag = getTagStyle(errorTag);
		return (stream, state) => {
			if (stream.match(str, Boolean(tag))) {
				pop(state);
				return tag ? makeLocalStyle(tag, state) : '';
			} else if (!stream.skipTo(str)) {
				stream.skipToEnd();
			}
			return makeLocalStyle(errorTag, state);
		};
	}

	@getTokenizer
	eatWikiText(style: string): Tokenizer {
		style = getTagStyle(style);
		const regex =
			/^(?:(?:RFC|PMID)[\p{Zs}\t]+\d+|ISBN[\p{Zs}\t]+(?:97[89][\p{Zs}\-\t]?)?(?:\d[\p{Zs}\-\t]?){9}[\dxX])\b/u;
		return (stream, state) => {
			let ch: string;
			if (stream.eol()) {
				return '';
			} else if (stream.sol()) {
				const {sof, redirect, tokenize} = state;
				if (sof) {
					if (stream.match(/^\s+$/u)) {
						return '';
					}
					state.sof = false;
					const mt = stream.match(this.redirectRegex);
					if (mt) {
						state.redirect = {colon: !mt[1]};
						return tokens.redirect;
					}
				} else if (redirect) {
					if (stream.match(/^\s+(?=$|\[\[)/u)) {
						return '';
					} else if (redirect.colon && stream.match(/^\s*:\s*(?=$|\[\[)/u)) {
						redirect.colon = false;
						return tokens.redirect;
					}
					state.redirect = false;
				}
				ch = stream.next()!;
				const isTemplate = pipeTokenizers.has(tokenize.name);
				switch (ch) {
					case '#':
					case ';':
					case '*':
						stream.backUp(1);
						return this.eatList(stream, state);
					case ':':
						// Highlight indented tables :{|, bug T108454
						if (stream.match(indentedTableRegex[isTemplate ? 1 : 0])) {
							chain(state, this.eatStartTable);
							return makeLocalTagStyle('list', state);
						}
						return this.eatList(stream, state);
					case '=': {
						const tmp = stream
							// eslint-disable-next-line redos/no-vulnerable
							.match(/^(={0,5})(.+(=\1\s*)(?:<!--(?:(?!-->).)*(?:-->\s*)?)?)$/u);
						// Title
						if (tmp) {
							stream.backUp(tmp[2]!.length);
							const level = tmp[1]!.length + 1;
							state.section = level;
							chain(state, this.inSectionHeader(tmp[3]!));
							return makeLocalStyle(tokens.sectionHeader, state);
						}
						break;
					}
					case '{':
						if (stream.match(tableRegex[isTemplate ? 1 : 0])) {
							chain(state, this.inTableDefinition());
							return makeLocalTagStyle('tableBracket', state);
						}
						break;
					case '-':
						if (stream.match(/^-{3,}/u)) {
							return tokens.hr;
						}
						break;
					default:
						if (!ch.trim()) {
							// Leading spaces is valid syntax for tables, bug T108454
							const mt = stream.match(spacedTableRegex[isTemplate ? 1 : 0]);
							if (mt) {
								chain(state, this.eatStartTable);
								return makeLocalStyle(mt[1] ? tokens.list : '', state);
							} else if (
								ch === ' '
								&& !/^ \s*(?=<!--)(?:\s|<!--(?:(?!-->).)*-->)+$/u.test(stream.string)
							) {
								return tokens.skipformatting;
							}
						}
				}
			} else {
				ch = stream.next()!;
			}

			switch (ch) {
				case '~':
					if (stream.match(/^~{2,4}/u)) {
						return tokens.signature;
					}
					break;
				case '<': {
					if (stream.match('!--')) { // comment
						return this.eatComment(state);
					}
					const isCloseTag = Boolean(stream.eat('/')),
						mt = stream.match(/^([a-z][^\s/>]*)>?/iu, false);
					if (mt) {
						const tagname = mt[1]!.toLowerCase();
						if (
							(tagname !== 'onlyinclude' || mt[0] === 'onlyinclude>')
							&& state.data.tags.includes(tagname)
						) {
							// Extension tag
							return this.eatExtTag(tagname, isCloseTag, state);
						} else if (this.permittedHtmlTags.has(tagname)) {
							// Html tag
							return this.eatHtmlTag(tagname, isCloseTag, state);
						}
					}
					break;
				}
				case '{': {
					// Can't be a variable when it starts with more than 3 brackets (T108450) or
					// a single { followed by a template. E.g. {{{!}} starts a table (T292967).
					if (stream.match(/^\{\{(?!\{|[^{}]*\}\}(?!\}))\s*/u)) {
						state.nVar++;
						chain(state, this.inVariable());
						return makeLocalTagStyle('templatevariableBracket', state);
					}
					const mt = stream.match(/^\{(?!\{(?!\{))/u);
					if (mt) {
						return this.eatTransclusion(stream, state) ?? makeStyle(style, state);
					}
					break;
				}
				case '_':
				case '＿': {
					const {pos} = stream;
					stream.eatWhile(ch);
					switch (stream.pos - pos) {
						case 0:
							break;
						case 1:
							return this.eatDoubleUnderscore(style, ch, stream, state);
						default:
							if (!stream.eol()) {
								stream.backUp(2);
							}
							return makeStyle(style, state);
					}
					break;
				}
				case '[':
					// Link Example: [[ Foo | Bar ]]
					if (stream.match(this.linkRegex)) {
						const {redirect} = state;
						if (redirect || /[^[\]|]/u.test(stream.peek() || '')) {
							state.nLink++;
							state.lbrack = undefined;
							const isFile = !redirect && Boolean(stream.match(this.fileRegex, false));
							chain(state, this.inLink(isFile));
							return makeLocalTagStyle(isFile ? 'fileBracket' : 'linkBracket', state);
						} else if (stream.match(']]')) {
							return makeStyle(style, state);
						}
					} else {
						const mt = stream.match(state.data.urlProtocols, false);
						if (mt) {
							state.nExtLink++;
							if (mt[1]) {
								chain(
									state,
									this.inChars('<', 'exttagBracket'),
									this.eatTagName('tvar'),
									this.inExternalLink(true),
								);
							} else {
								chain(state, this.eatExternalLinkProtocol(mt[2]!, false));
							}
							return makeLocalTagStyle('extlinkBracket', state);
						}
					}
					break;
				case "'": {
					const result = this.eatApostrophes(state)(stream, state);
					if (result) {
						return result;
					}
					break;
				}
				case ':':
					if (needColon(state)) {
						state.dt.n--;
						return makeLocalTagStyle('list', state);
					}
					break;
				case '&':
					return makeStyle(this.eatEntity(stream, style), state);
				case '-':
					if (this.config.variants?.length && stream.match(/^\{(?!\{)\s*/u)) {
						chain(state, this.inConvert(style, true));
						return makeLocalTagStyle('convertBracket', state);
					}
				// no default
			}
			if (state.stack.length === 0) {
				if (ch !== '_' && ch !== '＿') {
					// highlight free external links, bug T108448
					if (/[\p{L}\p{N}]/u.test(ch)) {
						stream.backUp(1);
					} else {
						stream.eatWhile(/[^\p{L}\p{N}_＿&'{[<\-~:]/u);
					}
					const mt = stream.match(this.urlProtocols, false);
					if (mt) {
						chain(state, this.eatExternalLinkProtocol(mt[0]));
						return makeStyle(style, state);
					}
					const mtMagic = stream.match(regex, false);
					if (mtMagic) {
						chain(state, this.inChars(mtMagic[0], 'magicLink'));
						return makeStyle(style, state);
					}
				}
				stream.eatWhile(/[\p{L}\p{N}]/u);
			}
			return makeStyle(style, state);
		};
	}

	@getTokenizer
	eatApostrophes(obj: Pick<State, 'bold' | 'italic'>): Tokenizer<string | false> {
		return (stream, state) => {
			// skip the irrelevant apostrophes ( >5 or =4 )
			if (stream.match(/^'*(?='{5})/u) || stream.match(/^'''(?!')/u, false)) {
				return false;
			} else if (stream.match("''''")) { // bold italic
				obj.bold = !obj.bold;
				obj.italic = !obj.italic;
				return makeLocalTagStyle('apostrophes', state);
			} else if (stream.match("''")) { // bold
				if (obj === state && state.data.firstSingleLetterWord === null) {
					prepareItalicForCorrection(stream, state);
				}
				obj.bold = !obj.bold;
				return makeLocalTagStyle('apostrophes', state);
			} else if (stream.eat("'")) { // italic
				obj.italic = !obj.italic;
				return makeLocalTagStyle('apostrophes', state);
			}
			return false;
		};
	}

	@getTokenizer
	eatExternalLinkProtocol({length}: string, free = true): Tokenizer {
		return (stream, state) => {
			stream.pos += length;
			state.tokenize = free ? this.inFreeExternalLink : this.inExternalLink();
			return free
				? makeTagStyle('freeExtlinkProtocol', state)
				: makeLocalTagStyle('extlinkProtocol', state);
		};
	}

	@getTokenizer
	inExternalLink(text?: boolean): Tokenizer {
		return (stream, state) => {
			const t = state.stack[0]!,
				equal = getEqual(t),
				isNested = t.name === 'inTableCell' || pipeTokenizers.has(t.name),
				pipe = (isNested ? '|' : '') + equal,
				peek = stream.peek();
			if (
				stream.sol()
				|| stream.match(/^\p{Zs}*\]/u)
				|| isNested && peek === '|'
				|| equal && peek === '='
			) {
				pop(state);
				return makeLocalTagStyle('extlinkBracket', state, 'nExtLink');
			} else if (text) {
				return stream.match(getExtLinkTextRegex(pipe))
					? makeTagStyle('extlinkText', state)
					: this.eatWikiText('extlinkText')(stream, state);
			} else if (stream.match(getExtLinkRegex(pipe))) {
				return makeLocalTagStyle('extlink', state);
			} else if (stream.match('<!--')) {
				return this.eatComment(state);
			}
			state.tokenize = this.inExternalLink(true);
			return '';
		};
	}

	@getTokenizer
	get inFreeExternalLink(): Tokenizer {
		return (stream, state) => {
			const mt = stream.match(freeRegex[0])!;
			if (!stream.eol() && mt[0].includes('(') && getPunctuations().includes(stream.peek()!)) {
				stream.match(freeRegex[1]);
			}
			if (stream.match('<!--', false)) {
				chain(state, this.inComment);
			} else {
				pop(state);
			}
			return makeTagStyle('freeExtlink', state);
		};
	}

	@getTokenizer
	inLink(file: boolean, section?: boolean): Tokenizer {
		const style = section
				? tokens[file ? 'error' : 'linkTosection']
				: `${tokens[file ? 'filePagename' : 'linkPagename']} ${tokens.pagename}`,
			re = section
				? /^(?:[^|<[\]{}]|<(?!!--|\/?[a-z]))+/iu
				: /^(?:&#(?:\d+|x[a-f\d]+);|[^#|<>[\]{}%]|%(?!3[ce]|[57][bd]))+/iu;
		let lt: number | undefined;
		return (stream, state) => {
			if (
				stream.sol()
				|| lt && stream.pos > lt
				|| stream.match(/^\s*\]\]/u)
				|| stream.match(/^\[\[/u, false)
			) {
				state.redirect = false;
				state.lbrack = false;
				pop(state);
				return makeLocalTagStyle(file ? 'fileBracket' : 'linkBracket', state, 'nLink');
			}
			lt = undefined;
			const space = stream.eatSpace(),
				{redirect} = state;
			if (!section && stream.match(/^#\s*/u)) {
				state.tokenize = this.inLink(file, true);
				return makeTagStyle(file ? 'error' : 'linkTosection', state);
			} else if (stream.match(/^\|\s*/u)) {
				state.tokenize = this.inLinkText(file);
				let s: TagName = redirect ? 'error' : 'linkDelimiter';
				if (file) {
					s = 'fileDelimiter';
					this.toEatImageParameter(stream, state);
				}
				return makeLocalTagStyle(s, state);
			}
			let regex;
			if (redirect) {
				[regex] = linkErrorRegex;
			} else if (section) {
				[, regex] = linkErrorRegex;
			} else {
				[,, regex] = linkErrorRegex;
			}
			if (stream.match(regex)) {
				return makeTagStyle('error', state);
			} else if (redirect) {
				stream.match(/^(?:[^|<>[\]{}%]|%(?!3[ce]|[57][bd]))+/iu);
				return makeStyle(style, state);
			} else if (stream.match(re) || space) {
				return makeStyle(style, state);
			} else if (
				stream.match(
					/^<(?!(?:includeonly|noinclude)(?:\/?>|\s|$)|tvar(?:\s|$))[/a-z]/iu,
					false,
				)
				&& !stream.match(/^<onlyinclude>/u, false)
			) {
				lt = stream.pos + 1;
			}
			return this.eatWikiText(section ? style : 'error')(stream, state);
		};
	}

	@getTokenizer
	inLinkText(file: boolean, gallery?: boolean): Tokenizer {
		const linkState = {bold: false, italic: false},
			regex = linkTextRegex[file ? 1 : 0];
		return (stream, state) => {
			const {imgLink, stack} = state,
				tmpstyle = `${tokens[file ? 'fileText' : 'linkText']} ${linkState.bold ? tokens.strong : ''} ${
					linkState.italic ? tokens.em : ''
				} ${file && imgLink ? tokens.pagename : ''}`,
				{redirect, lbrack} = state,
				closing = stream.match(']]');
			if (
				closing
				|| !file && stream.match('[[', false)
				|| !gallery
				&& stack[0]?.name === 'inTableCell'
				&& stream.sol() && stream.match(tableCellRegex, false)
			) {
				if (gallery) {
					return makeStyle(tmpstyle, state);
				} else if (closing && !redirect && lbrack && stream.peek() === ']') {
					stream.backUp(1);
					state.lbrack = false;
					return makeStyle(tmpstyle, state);
				}
				state.redirect = false;
				state.lbrack = false;
				pop(state);
				return makeLocalTagStyle(file ? 'fileBracket' : 'linkBracket', state, 'nLink');
			} else if (redirect) {
				if (!stream.skipTo(']]')) {
					stream.skipToEnd();
				}
				return makeLocalTagStyle('error', state);
			} else if (file && stream.match(/^\|\s*/u)) {
				this.toEatImageParameter(stream, state);
				return makeLocalTagStyle('fileDelimiter', state);
			} else if (stream.match(/^'(?=')/u)) {
				return this.eatApostrophes(linkState)(stream, state) || makeStyle(tmpstyle, state);
			} else if (
				file && isSolSyntax(stream, true, true)
				|| stream.sol() && stream.match('{|', false)
			) {
				return this.eatWikiText(tmpstyle)(stream, state);
			}
			const mt = stream.match(regex);
			if (lbrack === undefined && mt?.[0].includes('[')) {
				state.lbrack = true;
			}
			return mt ? makeStyle(tmpstyle, state) : this.eatWikiText(tmpstyle)(stream, state);
		};
	}

	toEatImageParameter(stream: StringStream, state: State): void {
		state.imgLink = false;
		const mt = stream.match(this.imgRegex, false);
		if (mt) {
			if (this.config.imageKeywords?.[`${mt[0]}$1`] === 'link') {
				state.imgLink = true;
			}
			chain(state, this.inChars(mt[0], 'imageParameter'));
		}
	}

	eatList(stream: StringStream, state: State): string {
		const mt = stream.match(/^[*#;:]*/u)!,
			{dt} = state;
		if (mt[0].includes(';')) {
			dt.n = mt[0].split(';').length - 1;
			copyNesting(dt, state);
		}
		return makeLocalTagStyle('list', state);
	}

	eatDoubleUnderscore(style: string, ch: '_' | '＿', stream: StringStream, state: State): Style {
		const {doubleUnderscore} = this.config,
			underscore = ch.repeat(2),
			name = stream.match(doubleUnderscoreRegex[ch]);
		if (name) {
			if (
				Object.hasOwn(doubleUnderscore[0], underscore + name[0].toLowerCase())
				|| Object.hasOwn(doubleUnderscore[1], underscore + name[0])
			) {
				return tokens.doubleUnderscore;
			} else if (!stream.eol()) {
				// Two underscore symbols at the end can be the beginning of another double underscored Magic Word
				stream.backUp(2);
			}
		}
		return makeStyle(style, state);
	}

	@getTokenizer<string>
	get eatStartTable(): Tokenizer<string> {
		return (stream, state) => {
			stream.match(/^(?:\{\||\{\{(?:\{\s*|\s*\()!\s*\}\})\s*/u);
			state.tokenize = this.inTableDefinition();
			return makeLocalTagStyle('tableBracket', state);
		};
	}

	@getTokenizer
	inTableDefinition(tr?: boolean, quote?: string, css?: boolean): Tokenizer {
		const style = quote === undefined
			? `${tokens.tableDefinition} mw-html-${tr ? 'tr' : 'table'}`
			: tokens.tableDefinitionValue + (css ? ' mw-css' : '');
		return (stream, state) => {
			if (stream.sol()) {
				state.tokenize = this.inTable;
				return '';
			}
			const t = state.stack[0]!,
				equal = getEqual(t);
			if (equal && stream.peek() === '=') {
				pop(state);
				return '';
			} else if (stream.match(/^(?:&|\{\{|<(?:!--|\/?[a-z]))/iu, false)) {
				return this.eatWikiText(style)(stream, state);
			} else if (quote) { // 有引号的属性值
				if (stream.eat(quote[0]!)) {
					state.tokenize = this.inTableDefinition(tr, quote[1], css);
				} else {
					stream.match(getTableDefinitionRegex(equal + quote[0]));
				}
				return makeLocalStyle(style, state);
			} else if (quote === '') { // 无引号的属性值
				if (peekSpace(stream)) {
					state.tokenize = this.inTableDefinition(tr);
					return '';
				}
				stream.match(tableDefinitionValueRegex[equal ? 1 : 0]);
				return makeLocalStyle(style, state);
			} else if (stream.match(/^=\s*/u)) {
				state.tokenize = this.inTableDefinition(tr, getQuote(stream), css);
				return makeLocalStyle(style, state);
			}
			const mt = stream.match(tableDefinitionRegex);
			if (mt && stream.peek() === '=') {
				state.tokenize = this.inTableDefinition(tr, undefined, /(?:^|\s)style\s*$/iu.test(mt[0]));
			}
			return makeLocalStyle(style, state);
		};
	}

	@getTokenizer
	get inTable(): Tokenizer {
		return (stream, state) => {
			if (stream.sol()) {
				stream.eatSpace();
				const mt = stream.match(/^(?:\||\{\{\s*!([!)\-+])?\s*\}\})/u);
				if (mt) {
					if (mt[1] === '-' || !mt[1] && stream.eat('-')) {
						stream.match(/^-*\s*/u);
						state.tokenize = this.inTableDefinition(true);
						return makeLocalTagStyle('tableDelimiter', state);
					} else if (mt[1] === '+' || !mt[1] && stream.match(/^\+\s*/u)) {
						state.tokenize = this.inTableCell(tokens.tableCaption);
						return makeLocalTagStyle('tableDelimiter', state);
					} else if (mt[1] === ')' || !mt[1] && stream.eat('}')) {
						pop(state);
						return makeLocalTagStyle('tableBracket', state);
					}
					stream.eatSpace();
					state.tokenize = this.inTableCell(tokens.tableTd, mt[1] !== '!');
					return makeLocalTagStyle('tableDelimiter', state);
				} else if (stream.match(/^!\s*/u)) {
					state.tokenize = this.inTableCell(tokens.tableTh);
					return makeLocalTagStyle('tableDelimiter', state);
				} else if (isSolSyntax(stream, true)) {
					return this.eatWikiText('error')(stream, state);
				}
			}
			return stream.match(wikiRegex)
				? makeTagStyle('error', state)
				: this.eatWikiText('error')(stream, state);
		};
	}

	@getTokenizer
	inTableCell(style: string, needAttr = true, firstLine = true): Tokenizer {
		return (stream, state) => {
			if (stream.sol()) {
				if (stream.match(tableCellRegex, false)) {
					state.tokenize = this.inTable;
					return '';
				} else if (firstLine) {
					state.tokenize = this.inTableCell(style, false, false);
					return '';
				} else if (isSolSyntax(stream, true)) {
					return this.eatWikiText(style)(stream, state);
				}
			}
			if (firstLine) {
				if (
					stream.match(/^(?:(?:\||\{\{\s*!\s*\}\}){2}|\{\{\s*!!\s*\}\})\s*/u)
					|| style === tokens.tableTh && stream.match(/^!!\s*/u)
				) {
					state.bold = false;
					state.italic = false;
					if (!needAttr) {
						state.tokenize = this.inTableCell(style);
					}
					return makeLocalTagStyle('tableDelimiter', state);
				} else if (needAttr && stream.match(/^(?:\||\{\{\s*!\s*\}\})\s*/u)) {
					state.bold = false;
					state.italic = false;
					state.tokenize = this.inTableCell(style, false);
					return makeLocalTagStyle('tableDelimiter2', state);
				} else if (needAttr && stream.match('[[', false)) {
					state.tokenize = this.inTableCell(style, false);
				}
			}
			const t = state.stack[0]!,
				equal = getEqual(t);
			if (equal && stream.peek() === '=') {
				pop(state);
				return '';
			}
			return stream.match(getTableCellRegex((firstLine ? '|!' : ':') + equal))
				? makeStyle(style, state)
				: this.eatWikiText(style)(stream, state);
		};
	}

	@getTokenizer
	inSectionHeader(str: string): Tokenizer {
		return (stream, state) => {
			if (stream.sol()) {
				pop(state);
				return '';
			} else if (stream.match(headerRegex)) {
				if (stream.eol()) {
					stream.backUp(str.length);
					state.tokenize = this.inStr(str, tokens.sectionHeader);
				} else if (stream.match(/^<!--(?:(?!-->).)*(?:-->[^=]*)?$/u, false)) {
					// T171074: handle trailing comments
					stream.backUp(str.length);
					state.tokenize = this.inStr('<!--', false, tokens.sectionHeader);
				}
				return makeLocalStyle(tokens.section, state);
			}
			return this.eatWikiText(tokens.section)(stream, state);
		};
	}

	@getTokenizer<string>
	get inComment(): Tokenizer<string> {
		return this.inStr('-->', 'comment', 'comment');
	}

	eatComment(state: State): string {
		chain(state, this.inComment);
		return makeLocalTagStyle('comment', state);
	}

	eatExtTag(tagname: string, isCloseTag: boolean, state: State): string {
		if (isCloseTag) {
			chain(state, this.inStr('>', 'error'));
			return makeLocalTagStyle('error', state);
		}
		chain(state, this.eatTagName(tagname));
		return makeLocalTagStyle('exttagBracket', state);
	}

	eatHtmlTag(tagname: string, isCloseTag: boolean, state: State): string {
		if (isCloseTag) {
			const {dt, inHtmlTag} = state;
			if (dt.n && dt.html) {
				dt.html--;
			}
			if (tagname === inHtmlTag.at(-1)) {
				inHtmlTag.pop();
			} else {
				chain(state, this.inStr('>', 'error'));
				const i = inHtmlTag.lastIndexOf(tagname);
				if (i !== -1) {
					inHtmlTag.splice(i, 1);
				}
				return makeLocalTagStyle('error', state);
			}
		}
		chain(state, this.eatTagName(tagname, isCloseTag, true));
		return makeLocalTagStyle('htmltagBracket', state);
	}

	@getTokenizer<string>
	eatTagName(name: string, isCloseTag?: boolean, isHtmlTag?: boolean): Tokenizer<string> {
		return (stream, state) => {
			stream.match(name, true, true);
			stream.eatSpace();
			if (isHtmlTag) {
				state.tokenize = isCloseTag
					? this.inStr('>', 'htmltagBracket')
					: this.inHtmlTagAttribute(name);
				return makeLocalTagStyle('htmltagName', state);
			}
			// it is the extension tag
			state.tokenize = isCloseTag ? this.inStr('>', 'exttagBracket') : this.inExtTagAttribute(name);
			return makeLocalTagStyle('exttagName', state);
		};
	}

	@getTokenizer
	inHtmlTagAttribute(name: string, quote?: string, css?: boolean): Tokenizer {
		const style = quote === undefined
			? `${tokens.htmltagAttribute} mw-html-${name}`
			: tokens.htmltagAttributeValue + (css ? ' mw-css' : '');
		return (stream, state) => {
			if (stream.match(new RegExp(`^${lookahead('<', state)}`, 'iu'), false)) {
				pop(state);
				return '';
			}
			let mt = stream.match(/^\/?>/u);
			if (mt) {
				if (!this.voidHtmlTags.has(name) && (mt[0] === '>' || !selfClosingTags.includes(name))) {
					state.inHtmlTag.push(name);
					state.dt.html++;
				}
				pop(state);
				return makeLocalTagStyle('htmltagBracket', state);
			}
			const t = state.stack[0]!,
				pipe = (pipeTokenizers.has(t.name) ? '|' : '') + getEqual(t);
			if (pipe.includes(stream.peek() || '')) {
				pop(state);
				return '';
			} else if (stream.match(/^(?:[&<]|\{\{)/u, false)) {
				return this.eatWikiText(style)(stream, state);
			} else if (quote) { // 有引号的属性值
				if (stream.eat(quote[0]!)) {
					state.tokenize = this.inHtmlTagAttribute(name, quote[1], css);
				} else {
					stream.match(getHtmlAttrRegex(pipe + quote[0]));
				}
				return makeLocalStyle(style, state);
			} else if (quote === '') { // 无引号的属性值
				if (peekSpace(stream, true)) {
					state.tokenize = this.inHtmlTagAttribute(name);
					return '';
				}
				stream.match(getHtmlAttrRegex(String.raw`\s${pipe}`));
				return makeLocalStyle(style, state);
			} else if (stream.match(/^=\s*/u)) {
				state.tokenize = this.inHtmlTagAttribute(name, getQuote(stream), css);
				return makeLocalStyle(style, state);
			}
			mt = stream.match(getHtmlAttrKeyRegex(pipe));
			if (mt && stream.peek() === '=') {
				state.tokenize = this.inHtmlTagAttribute(name, undefined, /(?:^|\s)style\s*$/iu.test(mt[0]));
			}
			return makeLocalStyle(style, state);
		};
	}

	@getTokenizer<string>
	inExtTagAttribute(
		name: string,
		quote?: string,
		isLang?: 'lang' | 'format' | false,
		isPage?: boolean,
		css?: boolean,
	): Tokenizer<string> {
		const style = `${tokens.exttagAttribute} mw-ext-${name}`,
			cssStyle = css ? ' mw-css' : '';
		const advance = (stream: StringStream, state: State, re: RegExp): string => {
			const mt = stream.match(re)!;
			if (isLang) {
				if (name !== 'score') {
					let lang = mt[0].trim().toLowerCase();
					if (lang === 'wikitext' || lang === 'wiki' && isLang === 'lang') {
						lang = 'mediawiki';
					} else if (isLang === 'format') {
						lang = '';
					}
					if (Object.values(this.config.tagModes).includes(lang) && lang in this) {
						state.extMode = this[lang as 'text/pre']();
					}
				} else if (mt[0].trim() === 'ABC') {
					state.extMode = true;
				}
			}
			return makeLocalStyle(
				tokens.exttagAttributeValue + (isPage ? ` ${tokens.pagename}` : '') + cssStyle,
				state,
			);
		};
		return (stream, state) => {
			if (stream.match('/>')) {
				if (name === 'tvar') {
					stream.backUp(1);
					return makeLocalTagStyle('error', state);
				}
				state.extMode = false;
				pop(state);
				return makeLocalTagStyle('exttagBracket', state);
			} else if (stream.eat('>')) {
				const {tagModes} = this.config;
				state.extName = name;
				state.extMode ||= Object.hasOwn(tagModes, name) && (tagModes[name]!) in this
					&& this[tagModes[name] as 'mediawiki']([
						...state.data.tags.filter(tag => tag !== name),
						...name === 'translate' ? ['tvar'] : [],
					]);
				if (typeof state.extMode !== 'boolean') {
					state.extState = state.extMode.startState!(0);
				}
				state.tokenize = this.eatExtTagArea(name);
				return makeLocalTagStyle('exttagBracket', state);
			} else if (quote) { // 有引号的属性值
				if (stream.eat(quote[0]!)) {
					const [, remains] = quote;
					state.tokenize = this.inExtTagAttribute(
						name,
						remains,
						Boolean(remains) && isLang,
						isPage && Boolean(remains),
						css,
					);
					return makeLocalStyle(tokens.exttagAttributeValue + cssStyle, state);
				}
				return advance(stream, state, getExtAttrRegex(quote[0]!));
			} else if (quote === '') { // 无引号的属性值
				if (peekSpace(stream, true)) {
					state.tokenize = this.inExtTagAttribute(name);
					return '';
				}
				return advance(stream, state, /^(?:[^>/\s]|\/(?!>))+/u);
			} else if (stream.match(/^=\s*/u)) {
				state.tokenize = this.inExtTagAttribute(name, getQuote(stream), isLang, isPage, css);
				return makeLocalStyle(style, state);
			}
			const mt = stream.match(/^(?:[^>/=]|\/(?!>))+/u)!;
			if (stream.peek() === '=') {
				let lang: 'lang' | 'format' | false = false;
				if (name === 'pre' && /(?:^|\s)format\s*$/iu.test(mt[0])) {
					lang = 'format';
				} else if (syntaxHighlight.has(name) && /(?:^|\s)lang\s*$/iu.test(mt[0])) {
					lang = 'lang';
				}
				state.tokenize = this.inExtTagAttribute(
					name,
					undefined,
					lang,
					name === 'templatestyles' && /(?:^|\s)src\s*$/iu.test(mt[0]),
					/(?:^|\s)style\s*$/iu.test(mt[0]),
				);
			}
			return makeLocalStyle(style, state);
		};
	}

	@getTokenizer<string>
	eatExtTagArea(name: string): Tokenizer<string> {
		return (stream, state) => {
			const {pos} = stream,
				i = stream.string.slice(pos).search(getExtTagCloseRegex(name));
			if (i === 0) {
				stream.match('</');
				state.tokenize = this.eatTagName(name, true);
				state.extName = false;
				state.extMode = false;
				state.extState = false;
				return makeLocalTagStyle('exttagBracket', state);
			}
			let origString = '';
			if (i !== -1) {
				origString = stream.string;
				stream.string = origString.slice(0, pos + i);
			}
			chain(state, this.inExtTokens(origString));
			return '';
		};
	}

	@getTokenizer<string>
	inExtTokens(origString: string): Tokenizer<string> {
		return (stream, state) => {
			const {extMode, extName, extState, section} = state;
			let ret = `mw-tag-${extName} ${section ? `mw-section--${section}` : ''}`;
			if (typeof extMode === 'boolean') {
				ret += ` ${tokens.exttag}`;
				stream.skipToEnd();
			} else {
				ret += ` ${extMode.token(stream, extState as object) ?? ''}`;
			}
			if (stream.eol()) {
				if (origString) {
					stream.string = origString;
				}
				pop(state);
			}
			return ret;
		};
	}

	@getTokenizer
	inVariable(pos = 0): Tokenizer {
		let tag: TagName = 'comment';
		if (pos === 0) {
			tag = 'templatevariableName';
		} else if (pos === 1) {
			tag = 'templatevariable';
		}
		const re = variableRegex[pos === 1 ? 1 : 0];
		return (stream, state) => {
			const sol = stream.sol();
			stream.eatSpace();
			if (stream.eol()) {
				return makeLocalStyle('', state);
			} else if (stream.eat('|')) {
				if (pos < 2) {
					state.tokenize = this.inVariable(pos + 1);
				}
				return makeLocalTagStyle('templatevariableDelimiter', state);
			} else if (stream.match(/^\}{2,3}/u)) {
				pop(state);
				return makeLocalTagStyle('templatevariableBracket', state, 'nVar');
			} else if (stream.match('<!--')) {
				return this.eatComment(state);
			} else if (pos === 0 && sol) {
				state.nVar--;
				pop(state);
				stream.pos = 0;
				return '';
			}
			return pos === 1 && isSolSyntax(stream) || !stream.match(re)
				? this.eatWikiText(tag)(stream, state)
				: (pos === 1 ? makeTagStyle : makeLocalTagStyle)(tag, state);
		};
	}

	eatTransclusion(stream: StringStream, state: State): string | undefined {
		const [{length}, subst] = stream.match(this.substRegex)!,
			tokenizers = subst ? [this.inSubst(subst)] : [];
		// Parser function
		if (stream.peek() === '#') {
			stream.backUp(length);
			state.nExt++;
			chain(state, ...tokenizers, this.inParserFunctionName());
			return makeLocalTagStyle('parserfunctionBracket', state);
		}
		// Check for parser function without '#'
		const name = stream.match(/^([^}<{|:：]+)(.?)/u, false);
		if (name) {
			const [, f, delimiter] = name as [string, string, string],
				fullWidth = delimiter === '：';
			let ff = f;
			if (fullWidth) {
				ff += '：';
			} else if (delimiter !== ':') {
				ff = f.trim();
			}
			const ffLower = ff.toLowerCase(),
				{functionSynonyms, variableIDs, functionHooks} = this.config,
				canonicalName = Object.hasOwn(functionSynonyms[1], ff) && functionSynonyms[1][ff]
					|| Object.hasOwn(functionSynonyms[0], ffLower) && functionSynonyms[0][ffLower];
			if (
				canonicalName
				&& (!delimiter || fullWidth || delimiter === ':' || delimiter === '}')
				&& !substs.has(canonicalName)
				&& (fullWidth || delimiter === ':' || !variableIDs || variableIDs.includes(canonicalName))
				&& (
					!functionHooks
					|| !fullWidth && delimiter !== ':'
					|| functionHooks.includes(canonicalName) || otherParserFunctions.has(canonicalName)
				)
			) {
				stream.backUp(length);
				state.nExt++;
				chain(state, ...tokenizers, this.inParserFunctionName());
				return makeLocalTagStyle('parserfunctionBracket', state);
			}
		}
		if (stream.match('}}')) {
			return undefined;
		}
		// Template
		stream.backUp(length);
		state.nTemplate++;
		chain(state, ...tokenizers, this.inTemplatePageName());
		return makeLocalTagStyle('templateBracket', state);
	}

	@getTokenizer<string>
	inSubst(subst?: string): Tokenizer<string> {
		return (stream, state) => {
			if (subst) {
				stream.eatSpace();
				stream.match(subst);
				stream.backUp(1);
				state.tokenize = this.inSubst();
				return makeLocalTagStyle('parserfunctionName', state);
			}
			stream.next();
			pop(state);
			return makeLocalTagStyle('parserfunctionDelimiter', state);
		};
	}

	/**
	 * 解析器函数名称
	 * @param n 强制匿名参数数量，Infinity 表示所有参数都为匿名参数
	 * @param ns 第`m`个参数的命名空间编号
	 * @param m 不是页面名的参数数量
	 */
	@getTokenizer<string>
	inParserFunctionName(n = Infinity, ns?: number, m?: number): Tokenizer<string> {
		return (stream, state) => {
			const sol = stream.sol(),
				space = stream.eatSpace();
			if (stream.eol()) {
				return makeLocalStyle('', state);
			} else if (stream.eat('}')) {
				pop(state);
				return makeLocalTagStyle(
					stream.eat('}') ? 'parserfunctionBracket' : 'error',
					state,
					'nExt',
				);
			} else if (stream.match('<!--')) {
				return this.eatComment(state);
			} else if (sol) {
				state.nExt--;
				pop(state);
				stream.pos = 0;
				return '';
			}
			const ch = stream.eat(/[:：|]/u);
			if (ch) {
				state.tokenize = this.inParserFunctionArgument(n, ns, m);
				return makeLocalTagStyle(space || ch === '|' ? 'error' : 'parserfunctionDelimiter', state);
			}
			const mt = stream.match(/^(?:[^:：}{|<>[\]\s]|\s(?![:：]))+/u);
			if (mt) {
				const name = mt[0].trim() + (stream.peek() === '：' ? '：' : ''),
					nameAfterHash = name.slice(1),
					[insensitive, sensitive] = this.config.functionSynonyms,
					cmName = insensitive[name.toLowerCase()] ?? sensitive[name],
					canonicalName = name.startsWith('#')
						? cmName ?? insensitive[nameAfterHash.toLowerCase()] ?? sensitive[nameAfterHash]
						: cmName;
				switch (canonicalName) {
					case 'invoke':
						state.tokenize = this.inParserFunctionName(2, 828);
						break;
					case 'widget':
						state.tokenize = this.inParserFunctionName(1, 274);
						break;
					case 'switch':
						state.tokenize = this.inParserFunctionName(1);
						break;
					case 'tag':
						state.tokenize = this.inParserFunctionName(2);
						break;
					case 'protectionlevel':
					case 'protectionexpiry':
					case 'contentmodel':
						state.tokenize = this.inParserFunctionName(Infinity, 0, 1);
						break;
					default: {
						const namespace = pageFunctions.get(canonicalName);
						if (namespace !== undefined || pageVariables.has(canonicalName)) {
							state.tokenize = this.inParserFunctionName(Infinity, namespace ?? 0);
						}
					}
				}
				return makeLocalTagStyle('parserfunctionName', state);
			}
			pop(state);
			return makeLocalStyle('', state, 'nExt');
		};
	}

	@getTokenizer
	inTemplatePageName(haveEaten?: boolean, anchor?: boolean): Tokenizer {
		const style = anchor ? tokens.error : `${tokens.templateName} ${tokens.pagename}`,
			chars = '{}<',
			re = anchor ? templateRegex : /^(?:&#(?:\d+|x[a-f\d]+);|[^|{}<>[\]#%]|%(?![\da-f]{2}))+/iu;
		return (stream, state) => {
			const sol = stream.sol(),
				space = stream.eatSpace();
			if (stream.eol()) {
				return makeLocalStyle('', state);
			} else if (stream.match('}}')) {
				pop(state);
				return makeLocalTagStyle('templateBracket', state, 'nTemplate');
			} else if (stream.match('<!--')) {
				return this.eatComment(state);
			} else if (
				stream.match(/^<\/?onlyinclude>/u)
				|| stream.match(
					/^<(?:(?:includeonly|noinclude)(?:\s[^>]*)?\/?>|\/(?:includeonly|noinclude)\s*>)/iu,
				)
				|| state.data.tags.includes('tvar')
				&& stream.match(/^<(?:tvar\s[^>]*>|\/tvar\s*>)/iu)
			) {
				return makeLocalTagStyle('comment', state);
			} else if (stream.eat('|')) {
				state.tokenize = this.inTemplateArgument(true);
				return makeLocalTagStyle('templateDelimiter', state);
			} else if (haveEaten && sol) {
				state.nTemplate--;
				pop(state);
				stream.pos = 0;
				return '';
			} else if (!anchor && stream.eat('#')) {
				state.tokenize = this.inTemplatePageName(true, true);
				return makeLocalTagStyle('error', state);
			} else if (
				!anchor
				&& stream.match(
					new RegExp(String.raw`^(?:[>[\]]|%[\da-f]{2}|${lookahead(chars, state)})+`, 'iu'),
				)
			) {
				return makeLocalTagStyle('error', state);
			} else if (!anchor && stream.peek() === '<') {
				pop(state);
				return makeLocalStyle('', state, 'nTemplate');
			} else if (space && !haveEaten) {
				return makeLocalStyle('', state);
			} else if (stream.match(re)) {
				if (!haveEaten) {
					state.tokenize = this.inTemplatePageName(true, anchor);
				}
				return makeLocalStyle(style, state);
			}
			return space
				? makeLocalStyle(style, state)
				: this.eatWikiText(style)(stream, state);
		};
	}

	/**
	 * 解析器函数参数
	 * @param n 强制匿名参数数量，Infinity 表示所有参数都为匿名参数
	 * @param ns 第`m`个参数的命名空间编号
	 * @param m 不是页面名的参数数量
	 */
	@getTokenizer
	inParserFunctionArgument(n: number, ns?: number, m = 0): Tokenizer {
		if (n === 0) {
			return this.inTemplateArgument(true, true);
		}
		const chars = n === 2 ? '}{<' : "}{<~'_＿-", // `#invoke`/`#tag`
			isPage = m === 0 && ns !== undefined,
			style = `${tokens.parserfunction} ${
				isPage ?
					`${tokens.pagename} mw-function-${ns}`
					: ''
			}`;
		return (stream, state) => {
			if (stream.eat('|')) {
				if (m) {
					state.tokenize = this.inParserFunctionArgument(n - 1, ns, m - 1);
				} else if (isPage || n !== Infinity) {
					state.tokenize = this.inParserFunctionArgument(n - 1);
				}
				return makeLocalTagStyle('parserfunctionDelimiter', state);
			} else if (stream.match('}}')) {
				pop(state);
				return makeLocalTagStyle('parserfunctionBracket', state, 'nExt');
			}
			return !isSolSyntax(stream)
				&& stream.match(parserFunctionRegex[isPage ? 0 : Number(needColon(state)) + 1]!(chars))
				? makeLocalStyle(style, state)
				: this.eatWikiText('parserfunction')(stream, state);
		};
	}

	@getTokenizer
	inTemplateArgument(expectName?: boolean, parserFunction?: boolean): Tokenizer {
		const tag = parserFunction ? 'parserfunction' : 'template';
		return (stream, state) => {
			const space = stream.eatSpace();
			if (stream.eol()) {
				return makeLocalTagStyle(tag, state);
			} else if (stream.eat('|')) {
				if (!expectName) {
					state.tokenize = this.inTemplateArgument(true, parserFunction);
				}
				return makeLocalTagStyle(parserFunction ? 'parserfunctionDelimiter' : 'templateDelimiter', state);
			} else if (stream.match('}}', false)) {
				if (space) {
					return makeLocalTagStyle(tag, state);
				}
				stream.pos += 2;
				pop(state);
				return makeLocalTagStyle(
					parserFunction ? 'parserfunctionBracket' : 'templateBracket',
					state,
					parserFunction ? 'nExt' : 'nTemplate',
				);
			} else if (stream.sol() && stream.peek() === '=') {
				const style = this.eatWikiText(tag)(stream, state);
				if (contains(style, tokens.sectionHeader)) {
					return style;
				}
				stream.pos = 0;
			}
			if (
				expectName && stream.match(
					new RegExp(String.raw`^(?:[^=|}{[<\-]|${lookahead('}{[<-', state)})*=`, 'iu'),
				)
			) {
				state.tokenize = this.inTemplateArgument(false, parserFunction);
				return makeLocalTagStyle(
					parserFunction ? 'parserfunctionArgumentName' : 'templateArgumentName',
					state,
				);
			} else if (isSolSyntax(stream) && stream.peek() !== '=') {
				return this.eatWikiText(tag)(stream, state);
			}
			return stream.match(needColon(state) ? argumentRegex : styleRegex) || space
				? makeLocalTagStyle(tag, state)
				: this.eatWikiText(tag)(stream, state);
		};
	}

	@getTokenizer
	inConvert(style: string, needFlag?: boolean, needLang = true, plain?: boolean): Tokenizer {
		return (stream, state) => {
			const space = stream.eatSpace();
			if (stream.match('}-')) {
				pop(state);
				return makeLocalTagStyle('convertBracket', state);
			} else if (needFlag && stream.match(/^[;\s\-a-z]*(?=\|)/iu)) {
				state.tokenize = this.inConvert(style, false, true, plain);
				chain(state, this.inStr('|', 'convertDelimiter'));
				return makeLocalTagStyle('convertFlag', state);
			} else if (stream.match(this.convertSemicolon!)) {
				if (needFlag || !needLang) {
					state.tokenize = this.inConvert(style, false, true, plain);
				}
				return makeLocalTagStyle('convertDelimiter', state);
			} else if (needLang && stream.match(this.convertLang!)) {
				state.tokenize = this.inConvert(style, false, false, plain);
				return makeLocalTagStyle('convertLang', state);
			} else if (plain) {
				if (stream.match('-{', false)) {
					return this.eatWikiText(style)(stream, state);
				}
				stream.match(/^(?:(?:[^}\-;=]|\}(?!-)|=(?!>)|-(?!\{))+|;|=>)/u);
				return makeStyle(style, state);
			}
			return !isSolSyntax(stream, true) && stream.match(this.convertRegex) || space
				? makeStyle(style, state)
				: this.eatWikiText(style)(stream, state);
		};
	}

	eatEntity(stream: StringStream, style: string): string {
		const entity = stream.match(/^(?:#x[a-f\d]+|#\d+|[a-z][a-z\d]*);/iu);
		return entity && isHtmlEntity(entity[0]) ? tokens.entity : style;
	}

	/**
	 * main entry
	 *
	 * @see https://codemirror.net/docs/ref/#language.StreamParser
	 *
	 * @param tags
	 */
	mediawiki(tags?: string[]): StreamParser<State> {
		return {
			startState: () => startState(
				this.eatWikiText(''),
				tags ?? this.tags,
				this.urlProtocols,
				tags === undefined,
			),

			copyState,

			token(stream: StringStream, state): string {
				const {data, tokenize} = state,
					{readyTokens} = data;
				let {oldToken} = data;
				while (
					oldToken
					&& (
						// 如果 PartialParse 的起点位于当前位置之后
						stream.pos > oldToken.pos
						|| stream.pos === oldToken.pos && tokenize !== oldToken.state.tokenize
					)
				) {
					oldToken = readyTokens.shift()!;
				}
				if (
					// 检查起点
					stream.pos === oldToken?.pos
					&& stream.string === oldToken.string
					&& cmpNesting(state, oldToken.state)
				) {
					const {pos, string, state: other, style} = readyTokens[0]!;
					for (const key in other) {
						if (key !== 'bold' && key !== 'italic') {
							// @ts-expect-error assign readonly properties
							state[key as keyof State] = other[key as keyof State];
						}
					}
					if (
						state.nLink === 0
						&& (!state.extName || typeof state.extMode === 'boolean')
						&& contains(style, tokens.apostrophes)
					) {
						if (data.mark === pos) {
							// rollback
							data.mark = null;
							// add one apostrophe, next token will be italic (two apostrophes)
							stream.string = string.slice(0, pos - 2);
							const s = state.tokenize(stream, state);
							stream.string = string;
							oldToken.pos++;
							data.oldToken = oldToken;
							return makeFullStyle(s, state);
						}
						const length = pos - stream.pos;
						if (length !== 3) {
							state.italic = !state.italic;
						}
						if (length !== 2) {
							state.bold = !state.bold;
						}
					} else if (contains(style, tokens.tableDelimiter)) {
						state.bold = false;
						state.italic = false;
					}
					// return first saved token
					data.oldToken = readyTokens.shift()!;
					stream.pos = pos;
					stream.string = string;
					return makeFullStyle(style, state);
				} else if (stream.sol()) {
					// reset bold and italic status in every new line
					state.bold = false;
					state.italic = false;
					state.section = 0;
					state.dt.n = 0;
					state.dt.html = 0;
					data.firstSingleLetterWord = null;
					data.firstMultiLetterWord = null;
					data.firstSpace = null;
					if (state.tokenize.name === 'inExtTokens') {
						pop(state); // dispose inExtTokens
						pop(state); // dispose eatExtTagArea
						state.extName = false;
						state.extMode = false;
						state.extState = false;
					}
				}
				readyTokens.length = 0;
				data.mark = null;
				data.oldToken = {pos: stream.pos, string: stream.string, state: copyState(state), style: ''};
				const {start} = stream;
				do {
					// get token style
					stream.start = stream.pos;
					const char = stream.peek(),
						style = state.tokenize(stream, state);
					if (contains(style, '-argument-name')) {
						const isTemplate = style.includes(tokens.templateArgumentName),
							argument = tokens[isTemplate ? 'template' : 'parserfunction'],
							argumentName = tokens[isTemplate ? 'templateArgumentName' : 'parserfunctionArgumentName'],
							delimiter = tokens[isTemplate ? 'templateDelimiter' : 'parserfunctionDelimiter'];
						for (let i = readyTokens.length - 1; i >= 0; i--) {
							const token = readyTokens[i]!;
							if (cmpNesting(state, token.state, true)) {
								const types = typeof token.style === 'string' && token.style.split(' '),
									j = types && types.indexOf(argument);
								if (j !== false && j !== -1) {
									types[j] = argumentName;
									token.style = types.join(' ');
								} else if (types && types.includes(delimiter)) {
									break;
								}
							}
						}
					} else if (contains(style, tokens.tableDelimiter2)) {
						for (let i = readyTokens.length - 1; i >= 0; i--) {
							const token = readyTokens[i]!;
							if (cmpNesting(state, token.state, true)) {
								const s = token.style,
									local = typeof s === 'string',
									type = !local
										&& s[0].split(' ')
											.find(t => t && !t.endsWith('-ground'));
								if (type && type.startsWith('mw-table-')) {
									token.style = `${
										s[0].replace('mw-table-', 'mw-html-')
									} ${tokens.tableDefinition}`;
								} else if (local && s.includes(tokens.tableDelimiter)) {
									break;
								}
							}
						}
					} else if (char === '|' && contains(style, tokens.convertDelimiter)) {
						let count = 0;
						for (let i = readyTokens.length - 1; i >= 0; i--) {
							const token = readyTokens[i]!;
							if (cmpNesting(state, token.state, true)) {
								const s = token.style;
								if (contains(s, tokens.convertBracket)) {
									count += token.char === '-' ? 1 : -1;
									if (count === 1) {
										break;
									}
								} else if (typeof s === 'object') {
									token.style = s[0]
										+ (s[0].includes(tokens.convertFlag) ? '' : ` ${tokens.convertFlag}`);
								}
							}
						}
					}
					// save token
					readyTokens.push({pos: stream.pos, char, string: stream.string, state: copyState(state), style});
				} while (/** @todo should end at table delimiter as well */ !stream.eol());
				if (!state.bold || !state.italic) {
					// no need to rollback
					data.mark = null;
				}
				stream.start = start;
				stream.pos = data.oldToken.pos;
				stream.string = data.oldToken.string;
				Object.assign(state, data.oldToken.state);
				return '';
			},

			indent(state, textAfter, context): number | null {
				const {extName, extMode, extState} = state;
				return extName && typeof extMode !== 'boolean' && extMode.indent
					? extMode.indent(extState as object, textAfter, context)
					: null;
			},

			languageData: {
				closeBrackets: {
					brackets: ['(', '[', '{', '"'],
					before: ')]}>',
				} satisfies CloseBracketConfig,
			},

			...!tags && {
				tokenTable: {
					...this.tokenTable,
					...this.hiddenTable,
					'': Tag.define(),
				},
			},
		};
	}

	'text/mediawiki'(tags?: string[]): StreamParser<State> {
		return this.mediawiki(tags);
	}

	'text/nowiki'(): StreamParser<Record<string, never>> {
		return {
			startState(): Record<string, never> {
				return {};
			},

			token: (stream: StringStream): string => {
				if (stream.eatWhile(/[^&]/u)) {
					return '';
				}
				// eat &
				stream.next();
				return this.eatEntity(stream, '');
			},
		};
	}

	@getTokenizer<string>
	inPre(begin?: boolean): Tokenizer<string> {
		return (stream, state) => {
			if (stream.match(begin ? /^<\/nowiki>/iu : /^<nowiki>/iu)) {
				state.tokenize = this.inPre(!begin);
				return tokens.ignored;
			} else if (this.hasVariants && stream.match('-{')) {
				chain(state, this.inConvert('', true, true, true));
				return tokens.convertBracket;
			} else if (stream.eat('&')) {
				return this.eatEntity(stream, '');
			}
			stream.match(this.preRegex[begin ? 1 : 0]);
			return '';
		};
	}

	'text/pre'(): StreamParser<State> {
		return {
			startState: () => startState(this.inPre(), [], this.urlProtocols),

			token: simpleToken,
		};
	}

	@getTokenizer<string>
	inNested(tag: string): Tokenizer<string> {
		const re = tag === 'ref' ? /^(?:\{|(?:[^<{]|\{(?!\{)|<(?!!--|ref(?:[\s/>]|$)))+)/iu : getNestedRegex(tag);
		return (stream, state) => {
			if (tag === 'ref') {
				if (stream.match('<!--')) {
					return this.eatComment(state);
				} else if (stream.match(/^\{{3}(?!\{|[^{}]*\}\}(?!\}))\s*/u)) {
					chain(state, this.inVariable());
					return tokens.templatevariableBracket;
				}
				const mt = stream.match(/^\{\{(?!\{(?!\{))/u);
				if (mt) {
					return this.eatTransclusion(stream, state) ?? tokens.ignored;
				}
			}
			if (stream.match(re)) {
				return tokens.ignored;
			}
			stream.eat('<');
			chain(state, this.eatTagName(tag));
			return tokens.exttagBracket;
		};
	}

	'text/references'(tags: string[]): StreamParser<State> {
		return {
			startState: () => startState(this.inNested('ref'), tags, this.urlProtocols),

			token: simpleToken,
		};
	}

	'text/choose'(tags: string[]): StreamParser<State> {
		return {
			startState: () => startState(this.inNested('option'), tags, this.urlProtocols),

			token: simpleToken,
		};
	}

	'text/combobox'(tags: string[]): StreamParser<State> {
		return {
			startState: () => startState(this.inNested('combooption'), tags, this.urlProtocols),

			token: simpleToken,
		};
	}

	@getTokenizer<string>
	get inInputbox(): Tokenizer<string> {
		return (stream, state) => {
			if (stream.match('<!--')) {
				chain(state, this.inComment);
				return tokens.comment;
			} else if (stream.match(/^\{\{(?!\{)/u)) {
				return this.eatTransclusion(stream, state) ?? '';
			}
			stream.match(/^(?:[^<{]|<(?!!--)|\{(?!\{(?!\{)))+/u);
			return '';
		};
	}

	'text/inputbox'(): StreamParser<State> {
		return {
			startState: () => startState(this.inInputbox, [], this.urlProtocols),

			token: simpleToken,
		};
	}

	@getTokenizer
	inGallery(section?: boolean): Tokenizer {
		const style = section ? tokens.error : `${tokens.filePagename} ${tokens.pagename}`,
			regex = section ? /^(?:[[}\]]|\{(?!\{))+/u : /^(?:[>[}\]]|\{(?!\{)|<(?!!--))+/u,
			re = section ? /^(?:[^|<[\]{}]|<(?!!--))+/u : /^(?:&#(?:\d+|x[a-f\d]+);|[^#|<>[\]{}])+/u;
		return (stream, state) => {
			const space = stream.eatSpace();
			if (!section && stream.match(/^#\s*/u)) {
				state.tokenize = this.inGallery(true);
				return makeTagStyle('error', state);
			} else if (stream.match(/^\|\s*/u)) {
				state.tokenize = this.inLinkText(true, true);
				this.toEatImageParameter(stream, state);
				return makeLocalTagStyle('fileDelimiter', state);
			} else if (stream.match(regex)) {
				return makeTagStyle('error', state);
			}
			return stream.match(re) || space
				? makeStyle(style, state)
				: this.eatWikiText(section ? style : 'error')(stream, state);
		};
	}

	'text/gallery'(tags: string[]): StreamParser<State> {
		return {
			startState: () => startState(this.inGallery(), tags, this.urlProtocols),

			token: (stream: StringStream, state): string => {
				if (stream.sol()) {
					Object.assign(state, startState(this.inGallery(), state.data.tags, this.urlProtocols));
				}
				return simpleToken(stream, state);
			},
		};
	}

	'text/math'(): StreamParser<object> {
		return math;
	}

	json(): StreamParser<object> {
		return jsonBasic;
	}

	jsonc(): StreamParser<object> {
		return jsonc;
	}

	lilypond(): StreamParser<object> {
		return lilypond;
	}
}
