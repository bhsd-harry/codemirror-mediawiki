/**
 * @author MusikAnimal, Bhsd and others
 * @license GPL-2.0-or-later
 * @see https://gerrit.wikimedia.org/g/mediawiki/extensions/CodeMirror
 */

import {
	StreamLanguage,
	syntaxTree,
} from '@codemirror/language';
import {isUnderscore} from '@bhsd/cm-util';
import {commonHtmlAttrs, htmlAttrs, extAttrs} from 'wikiparser-node/dist/util/sharable.mjs';
import {htmlTags, hasTag, getTypes} from './config.js';
import {
	extCompletion,
} from './constants.js';
import {MediaWiki} from './token.js';
import {
	getCompletions,
	getExtTags,
} from './util.js';
import type {
	StreamParser,
	Language,
} from '@codemirror/language';
import type {EditorState} from '@codemirror/state';
import type {
	CompletionContext,
	CompletionSource,
	Completion,
	CompletionResult,
} from '@codemirror/autocomplete';
import type {SyntaxNode} from '@lezer/common';
import type {
	MwConfig,
} from './token.js';
import type {TagName} from './config.js';

declare interface CompletionData {
	state: EditorState;
	name: string;
	types: Set<string>;
	prevSibling: SyntaxNode | null;
	pos: number;
	to: number;
	start: number;
	search: string;
	explicit: boolean;
	isTemplate: boolean;
}

const getDataForCompletion = (context: CompletionContext): CompletionData => {
	const {state, pos, explicit} = context,
		node = syntaxTree(state).resolveInner(pos, -1),
		{name, prevSibling, from, to} = node,
		types = getTypes(name),
		isParserFunction = hasTag(types, 'parserfunctionName'),
		/** 开头不包含` `，但可能包含`_` */ search = state.sliceDoc(from, pos).trimStart();
	return {
		state,
		name,
		types,
		prevSibling,
		pos,
		to,
		start: pos - search.length,
		search,
		explicit,
		isTemplate: isParserFunction || hasTag(types, 'templateName'),
	};
};

export class FullMediaWiki extends MediaWiki {
	declare readonly extTags;
	declare readonly htmlTags;
	declare readonly protocols;
	declare readonly imgKeys;

	readonly htmlAttrs = [
		...getCompletions([...commonHtmlAttrs], 'property'),
		{type: 'variable', label: 'data-', detail: '*'},
		{type: 'namespace', label: 'xmlns:', detail: '*'},
	];

	readonly elementAttrs = new Map(Object.entries(htmlAttrs).map(([key, value]) => [
		key,
		getCompletions([...value], 'property'),
	]));

	readonly extAttrs = new Map(Object.entries(extAttrs).map(([key, value]) => [
		key,
		getCompletions([...value], 'property'),
	]));

	#doubleUnderscore;
	#functionSynonyms;

	constructor(
		config: MwConfig,
	) {
		super(config);
		const {
			urlProtocols,
			functionSynonyms,
			doubleUnderscore,
		} = config;
		this.extTags = getCompletions(this.tags, 'type');
		this.htmlTags = getCompletions(htmlTags.filter(tag => !this.tags.includes(tag)), 'type');
		this.protocols = urlProtocols.split('|').map((label): Completion => ({
			type: 'namespace',
			label: label.replaceAll(String.raw`\/`, '/'),
		}));
		this.imgKeys = this.img.map((label): Completion => label.endsWith('$1')
			? {type: 'property', label: label.slice(0, -2), detail: '$1'}
			: {type: 'keyword', label});
		this.#doubleUnderscore = getCompletions(
			doubleUnderscore.flatMap(obj => Object.keys(obj).map(s => s.toUpperCase())).filter(isUnderscore),
			'constant',
		);
		this.#functionSynonyms = functionSynonyms.flatMap((obj, i) => Object.keys(obj).map((label): Completion => ({
			type: i ? 'constant' : 'function',
			label,
		})));
	}

	override mediawiki(tags?: string[]): StreamParser<any> { // oxlint-disable-line @typescript-eslint/no-explicit-any
		const parser = super.mediawiki(tags);
		parser.languageData!['autocomplete'] = this.completionSource;
		return parser;
	}

	get doubleUnderscore(): Completion[] {
		return this.#doubleUnderscore;
	}

	get functionSynonyms(): Completion[] {
		return this.#functionSynonyms;
	}

	/** 自动补全魔术字和标签名 */
	get completionSource(): CompletionSource {
		return (context): CompletionResult | null => {
			const {
				state,
				name: n,
				types,
				prevSibling,
				pos,
				start,
				search,
				explicit,
				isTemplate,
			} = getDataForCompletion(context);
			const obj = {
				options: this.functionSynonyms,
				validFor: /^[^|{}<>[\]#:]*$/u,
			};
			// 模板名
			if (isTemplate) {
				return search.includes(':')
					? null
					: {
						from: start,
						...obj,
					};
			} else if (explicit && hasTag(types, 'templateBracket') && context.matchBefore(/\{\{$/u)) {
				return {
					from: pos,
					...obj,
				};
			}
			const isTagName = hasTag(types, ['htmltagName', 'exttagName']),
				explicitMatch = explicit && context.matchBefore(/\s$/u),
				validForAttr = /^[a-z]*$/iu;
			if (
				isTagName && explicitMatch
				|| hasTag(types, ['htmltagAttribute', 'exttagAttribute', 'tableDefinition'])
			) {
				const tagName = isTagName ? search.trim() : /mw-(?:ext|html)-([a-z]+)/u.exec(n)![1]!,
					mt = explicitMatch || context.matchBefore(
						hasTag(types, 'tableDefinition') ? /[\s|-][a-z]+$/iu : /\s[a-z]+$/iu,
					);
				return mt && (mt.from < start || /^\s/u.test(mt.text))
					? {
						from: mt.from + 1,
						options: [
							...tagName === 'meta' || tagName === 'link'
							|| Object.hasOwn(this.config.tags, tagName) && !this.elementAttrs.has(tagName)
								? []
								: this.htmlAttrs,
							...this.elementAttrs.get(tagName) ?? [],
							...this.extAttrs.get(tagName) ?? [],
						],
						validFor: validForAttr,
					}
					: null;
			} else if (explicit && hasTag(types, ['tableTd', 'tableTh', 'tableCaption'])) {
				const [, tagName] = /mw-table-([a-z]+)/u.exec(n) as string[] as [string, string],
					mt = context.matchBefore(/[\s|!+][a-z]*$/iu);
				if (mt && (mt.from < start || /^\s/u.test(mt.text))) {
					return {
						from: mt.from + 1,
						options: [
							...this.htmlAttrs,
							...this.elementAttrs.get(tagName) ?? [],
						],
						validFor: validForAttr,
					};
				}
			} else if (hasTag(types, [
				'comment',
				'templatevariableName',
				'templateName',
				'parserfunctionName',
				'linkPagename',
				'linkTosection',
				'filePagename',
				'extlink',
			])) {
				// 不可能是状态开关、标签、协议或图片参数名
				return null;
			} else if (
				'math' in extCompletion
				&& hasTag(types, ['mw-tag-math', 'mw-tag-chem', 'mw-tag-ce'] as string[] as TagName[])
				&& (types.size === 1 || hasTag(types, ['keyword', 'invalid', 'mw-unknown'] as string[] as TagName[]))
			) {
				const mt = context.matchBefore(/\\[a-z]*$/iu);
				return mt && {
					from: mt.from,
					options: extCompletion['math'],
					validFor: /^[a-z]*$/iu,
				};
			} else if (
				'score' in extCompletion
				&& hasTag(types, 'mw-tag-score' as TagName)
				&& (types.size === 1 || hasTag(types, ['keyword', 'mw-unknown'] as string[] as TagName[]))
			) {
				const mt = context.matchBefore(/\\[-a-z]*$/iu);
				return mt && {
					from: mt.from,
					options: extCompletion['score'],
					validFor: /^[-a-z]*$/iu,
				};
			}
			let mt = context.matchBefore(/__(?:(?!__)[\p{L}\p{N}_])*$/u);
			if (mt) {
				return {
					from: mt.from,
					options: this.doubleUnderscore,
					validFor: /^[\p{L}\p{N}]*$/u,
				};
			}
			mt = context.matchBefore(/<\/?[a-z\d]*$/iu);
			const extTags = getExtTags([...types]);
			if (mt && (explicit || mt.to - mt.from > 1)) {
				const validFor = /^[a-z\d]*$/iu;
				if (mt.text[1] === '/') {
					const mt2 = context
							.matchBefore(/<[a-z\d]+(?:\s[^\n<>]*)?>(?:(?!<\/?[a-z]).)*<\/[a-z\d]*$/iu),
						target = /^<([a-z\d]+)/iu.exec(mt2?.text ?? '')?.[1]!.toLowerCase(),
						extTag = extTags.at(-1),
						closed = /^\s*>/u.test(state.sliceDoc(pos)),
						options = [
							...this.htmlTags.filter(({label}) => !this.voidHtmlTags.has(label)),
							...extTag ? [{type: 'type', label: extTag, boost: 50}] : [],
						],
						i = this.permittedHtmlTags.has(target) && options.findIndex(({label}) => label === target);
					if (i !== false && i !== -1) {
						options[i] = {type: 'type', label: target!, boost: 99};
					}
					return {
						from: mt.from + 2,
						options: closed
							? options
							: options.map((option): Completion => ({...option, apply: `${option.label}>`})),
						validFor,
					};
				}
				return {
					from: mt.from + 1,
					options: [
						...this.htmlTags,
						...this.extTags.filter(({label}) => !extTags.includes(label)),
					],
					validFor,
				};
			}
			const isDelimiter = explicit && hasTag(types, 'fileDelimiter');
			if (
				isDelimiter
				|| hasTag(types, ['fileText', 'imageParameter'])
				&& hasTag(prevSibling?.name, 'fileDelimiter')
				&& !search.includes('[')
			) {
				const equal = state.sliceDoc(pos, pos + 1) === '=';
				return {
					from: isDelimiter ? pos : prevSibling!.to,
					options: equal
						? this.imgKeys.map((option): Completion => ({
							...option,
							apply: option.label.replace(/=$/u, ''),
						}))
						: this.imgKeys,
					validFor: /^[^|{}<>[\]$]*$/u,
				};
			} else if (!hasTag(types, ['linkText', 'extlinkText'])) {
				mt = context.matchBefore(/(?:^|[^[])\[[a-z:/]*$/iu);
				if (mt && (explicit || !mt.text.endsWith('['))) {
					return {
						from: mt.from + (mt.text[1] === '[' ? 2 : 1),
						options: this.protocols,
						validFor: /^[a-z:/]*$/iu,
					};
				}
			}
			return null;
		};
	}
}

/**
 * Get the stream language for Wikitext.
 * @param config Configuration for the MediaWiki mode
 */
export const mediawikiBase = (
	config: MwConfig,
): Language => {
	const mode = new FullMediaWiki(
			config,
		),
		lang = StreamLanguage.define(mode.mediawiki());
	return lang;
};
