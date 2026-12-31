import {sanitizeInlineStyle} from '@bhsd/common';
import {loadScript, getWikiparse, getLSP} from '@bhsd/browser';
import {styleLint} from '@bhsd/stylelint-util';
import type {Diagnostic as DiagnosticBase, Range, Position} from 'vscode-languageserver-types';
import type {Linter} from 'eslint';
import type {
	Warning,
	Config,
} from 'stylelint';
import type {Diagnostic} from 'luacheck-browserify';
import type {ConfigGetter} from '@bhsd/browser';
import type {Option} from '@bhsd/cm-util';
import type {
	QuickFixData,
	AST,
} from 'wikiparser-node';

declare type asyncLinter<
	T,
	S = Record<string, unknown>,
> = (
	(
		text: string,
		config?: Option,
	) => T
) & {
	config?: S;
	// oxlint-disable-next-line @typescript-eslint/method-signature-style
	fixer?: (this: void, code: string, rule?: string) => string | Promise<string>;
};

/**
 * @param opt 初始化选项
 * @param obj 仅用于wikiparse.LanguageService
 */
declare type getAsyncLinter<
	T,
	S = never,
	R = never,
> = (
	opt?: S,
	obj?: R,
) => Promise<asyncLinter<T>>;
declare interface MixedDiagnostic extends Omit<DiagnosticBase, 'range' | 'message'> {
	range?: Range;
	message: string;
	from?: number;
	to?: number;
}

export const stylelintRepo = 'npm/@bhsd/stylelint-browserify@18';
export const eslintRepo = 'npm/@bhsd/eslint-browserify/+esm',
	/** @todo 替换为专为MediaWiki准备的ES10 bundle以减小体积 */
	luacheckRepo = 'npm/luacheck-browserify';

/**
 * 计算位置
 * @param range 范围
 * @param lineOrOffset 行号或相对位置
 * @param column 列号
 * @test
 */
export const offsetAt = (range: [number, number], lineOrOffset: number, column?: number): number => {
	if (column === undefined) {
		return Math.min(range[1], range[0] + Math.max(0, lineOrOffset));
	} else if (lineOrOffset === -2) {
		return range[0];
	}
	return lineOrOffset === 0 ? range[1] : range[0] + column;
};

/**
 * 获取伪CSS代码块的前缀
 * @param token AST 节点
 * @param token.type 节点类型
 * @param token.tag 节点标签
 * @param i 节点序号
 * @test
 */
export const getPrefix = ({type, tag}: AST, i: number): string =>
	`${type === 'ext-attr' ? 'div' : tag as string}#${i}{\n`;

/**
 * 将偏移量转换为位置
 * @param code 代码字符串
 * @param index 偏移量
 * @test
 */
export const indexToPos = (code: string, index: number): Position => {
	const lines = code.slice(0, index).split('\n');
	return {line: lines.length - 1, character: lines.at(-1)!.length};
};

/**
 * 判断是否为 Stylelint 设置
 * @param config 设置
 */
export const isStylelintConfig = (config?: Config | Config['rules']): config is Config =>
	Boolean(config && ('extends' in config || 'rules' in config));

/**
 * 获取 Wikitext LSP
 * @param opt 选项
 * @param opt.cdn jsDelivr CDN，不含库名
 * @param obj 对象
 * @test
 */
export const getWikiLinter: getAsyncLinter<
	Promise<MixedDiagnostic[]>,
	Option,
	object
> = async (opt, obj) => {
	const cdn = opt?.['cdn'] as string | undefined;
	await getWikiparse({
		getConfig: opt?.['getConfig'] as ConfigGetter | undefined,
		langs: opt?.['i18n'] as string | string[] | undefined,
		cdn,
	});
	const lsp = getLSP(obj!, opt?.['include'] as boolean | undefined)!;
	const cssLint =
		await getCssLinter(cdn && `${cdn}/${stylelintRepo}`);
	const linter: asyncLinter<Promise<MixedDiagnostic[]>> = async (
		text,
		config,
	) => {
		const defaultSeverity = config?.['defaultSeverity'] as string | number | undefined ?? 2,
			diagnostics = (await lsp.provideDiagnostics(text) as MixedDiagnostic[])
				.filter(({code, severity}) => Number(config?.[code!] ?? defaultSeverity) > Number(severity === 2)),
			tokens = 'findStyleTokens' in lsp
				&& config?.['invalid-css'] !== '0'
				? await lsp.findStyleTokens()
				: [];
		if (tokens.length === 0) {
			return diagnostics;
		}
		const lines = tokens.map((token, i) => `${getPrefix(token, i)}${
			sanitizeInlineStyle(token.childNodes![1]!.childNodes![0]!.data!)
				.replaceAll('\n', ' ')
		}\n}`);
		const cssConfig = config?.['css'] as Config | Config['rules'] | undefined,
			isConfig = isStylelintConfig(cssConfig),
			rules: Config['rules'] = {},
			ruleConfig = isConfig ? cssConfig.rules : cssConfig;
		for (const key in ruleConfig) {
			const value = ruleConfig[key];
			// 只能禁用规则
			if (!value) {
				rules[key] = value;
			}
		}
		return [
			...diagnostics,
			...(await cssLint(
				lines.join('\n'),
				isConfig ? {...cssConfig, rules} : rules,
			)).map(({line, column, endLine, endColumn, rule, severity, text: message, fix}): MixedDiagnostic => {
				const i = Math.ceil(line / 3),
					{range} = tokens[i - 1]!.childNodes![1]!.childNodes![0]!,
					from = offsetAt(range, line - 3 * i, column - 1),
					diagnostic: MixedDiagnostic = {
						from,
						to: endLine === undefined ? from : offsetAt(range, endLine - 3 * i, endColumn! - 1),
						severity: severity === 'error'
							? 1
							: 2,
						source: 'Stylelint',
						code: rule,
						message,
					};
				if (fix) {
					const {length} = getPrefix(tokens[i - 1]!, i),
						before = lines.slice(0, i - 1).join('\n').length + length + (i - 1 && 1);
					diagnostic.data = [
						{
							range: {
								start: indexToPos(text, offsetAt(range, fix.range[0] - before)),
								end: indexToPos(text, offsetAt(range, fix.range[1] - before)),
							},
							newText: fix.text,
							title: 'Fix: Stylelint',
							fix: true,
						} satisfies QuickFixData,
					];
				}
				return diagnostic;
			}),
		];
	};
	if ('resolveCodeAction' in lsp) {
		linter.fixer = async (_, rule): Promise<string> =>
			(await lsp.resolveCodeAction(rule)).edit!.changes!['']![0]!.newText;
	}
	return linter;
};

const jsEnv = /* #__PURE__ */ ((): Linter.LegacyConfig['env'] => ({browser: true, es2024: true}))();
export const jsConfig = /* #__PURE__ */ ((): Option => ({
	env: {...jsEnv, jquery: true},
	globals: {
		mw: 'readonly',
		mediaWiki: 'readonly',
		OO: 'readonly',
		addOnloadHook: 'readonly',
		importScriptURI: 'readonly',
		importScript: 'readonly',
		importStylesheet: 'readonly',
		importStylesheetURI: 'readonly',
	},
} satisfies Linter.LegacyConfig))();

/**
 * 获取 ESLint
 * @param cdn CDN 地址
 * @test
 */
export const getJsLinter: getAsyncLinter<Linter.LintMessage[], string> = async (cdn = eslintRepo) => {
	await loadScript(cdn, 'eslint', false, true);
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
	const esLinter = new (eslint.LegacyLinter ?? eslint.Linter)(),
		conf: Linter.LegacyConfig = {
			env: jsEnv,
			parserOptions: {ecmaVersion: 15, sourceType: 'module'},
		};
	const linter: asyncLinter<Linter.LintMessage[], Linter.LegacyConfig> = (
		text,
		opt: Linter.LegacyConfig | null | undefined,
	) => {
		const config: Linter.LegacyConfig & {filename?: string} = {...conf, ...opt};
		if (!('rules' in config)) {
			let {extends: ex = []} = config;
			if (!Array.isArray(ex)) {
				ex = [ex];
			}
			if (!ex.includes('eslint:recommended')) {
				ex.push('eslint:recommended');
			}
			config.extends = ex;
		}
		linter.config = config;
		return esLinter.verify(text, config, config.filename)
			.filter(({ruleId, message}) => message !== `Definition for rule '${ruleId}' was not found.`);
	};
	linter.fixer = (code, rule): string => esLinter.verifyAndFix(
		code,
		rule ? {...linter.config, extends: [], rules: {[rule]: linter.config!.rules?.[rule] ?? 2}} : linter.config!,
	).output;
	return linter as asyncLinter<Linter.LintMessage[]>;
};

/**
 * 获取 Stylelint
 * @param cdn CDN 地址
 * @test
 */
export const getCssLinter: getAsyncLinter<Promise<Warning[]>, string> = async (cdn = stylelintRepo) => {
	await loadScript(cdn, 'stylelint');
	const linter: asyncLinter<
		Promise<Warning[]>,
		Config
	> = async (
		code,
		opt,
	) => {
		const warnings = await styleLint(
			stylelint,
			code,
			opt,
		);
		linter.config = opt && !isStylelintConfig(opt) ? {rules: opt} : opt!;
		return warnings;
	};
	linter.fixer = (code, rule): Promise<string> => {
		if (!linter.config) {
			throw new Error('Fixer unavailable!');
		}
		return styleLint(
			stylelint,
			code,
			rule ? {extends: [], rules: {[rule]: linter.config.rules?.[rule] ?? true}} : linter.config,
			true,
		);
	};
	return linter;
};

/**
 * 获取 Luacheck
 * @param cdn CDN 地址
 * @test
 */
export const getLuaLinter: getAsyncLinter<Promise<Diagnostic[]>, string> = async (cdn = luacheckRepo) => {
	await loadScript(cdn, 'luacheck');
	// eslint-disable-next-line @typescript-eslint/await-thenable
	const luachecker = await luacheck();
	const linter: asyncLinter<Promise<Diagnostic[]>> = async (text, opt) => {
		linter.config = (opt ?? undefined)!;
		// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
		luachecker.setConfig?.(linter.config as Parameters<typeof luacheck>[0]);
		return (await luachecker.queue(text)).filter(
			({severity, code, name}: Diagnostic & {name?: string}) => severity && (code !== '212' || name !== '...'),
		);
	};
	return linter;
};
