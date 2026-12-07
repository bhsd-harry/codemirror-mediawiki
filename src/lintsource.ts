import {
	syntaxTree,
} from '@codemirror/language';
import {
	getWikiLinter,
} from './linter.js';
import {posToIndex, toConfigGetter} from './util.js';
import {hasTag} from './config.js';
import type {EditorView} from '@codemirror/view';
import type {
	Text,
} from '@codemirror/state';
import type {
	Diagnostic,
	Action,
	LintSource,
} from '@codemirror/lint';
import type {
	QuickFixData,
	ConfigData,
	LintConfig,
} from 'wikiparser-node';
import type {DocRange} from './util.js';
import type {TagName} from './config.js';

export type LintSourceGetter = (
	opt: ConfigData,
	lintConfig?: LintConfig,
) => LintSource | Promise<LintSource>;
export interface ExtendedAction extends Action {
	tooltip: string | undefined;
}

/**
 * 获取指定行列的位置
 * @param doc 文档
 * @param line 行号
 * @param column 列号
 * @param from 子语言起始位置
 */
export const pos = (doc: Text, line: number, column: number, from = 0): number => {
	if (from === 0) {
		return posToIndex(doc, {line: line - 1, character: column - 1});
	}
	const lineDesc = doc.lineAt(from);
	return posToIndex(doc, {
		line: lineDesc.number + line - 2,
		character: (line === 1 ? from - lineDesc.from : 0) + column - 1,
	});
};

/**
 * 将行列范围转换为位置范围
 * @ignore
 */
export const getRange = (
	doc: Text,
	line: number,
	column: number,
	endLine?: number,
	endColumn?: number,
	f = 0,
	t = Infinity,
): DocRange => {
	const start = pos(doc, line, column, f);
	return {
		from: start,
		to: endLine === undefined ? Math.min(t, start + 1) : pos(doc, endLine, endColumn!, f),
	};
};

const wikiLintSource = async (
	wikiLint: Awaited<ReturnType<typeof getWikiLinter>>,
	text: string,
	opt: EditorView,
	doc: Text,
	/* eslint-disable unicorn/no-unnecessary-parameters */
	f = 0,
	t?: number,
	/* eslint-enable unicorn/no-unnecessary-parameters */
): Promise<Diagnostic[]> => (await wikiLint(text, opt))
	.map(({severity, code, message, range: r, from, to, data = [], source}): Diagnostic => ({
		source: source!,
		severity: severity === 2 ? 'warning' : 'error',
		message: source === 'Stylelint' ? message : `${message} (${code})`,
		actions: (data as QuickFixData[]).map(({title, range, newText}): Action => ({
			name: title,
			apply(view): void {
				view.dispatch({
					changes: {
						...getRange(
							doc,
							range.start.line + 1,
							range.start.character + 1,
							range.end.line + 1,
							range.end.character + 1,
							f,
							t,
						),
						insert: newText,
					},
				});
			},
		})),
		...from === undefined
			? getRange(doc, r!.start.line + 1, r!.start.character + 1, r!.end.line + 1, r!.end.character + 1, f, t)
			: {from: from + f, to: (to ?? from) + f},
	}));

/**
 * @implements
 */
export const getWikiLintSource: LintSourceGetter =
	async (
		opt,
		v,
	): Promise<LintSource> => {
		const options = toConfigGetter(opt);
		const wikiLint = await getWikiLinter(options, v);
		const lintSource: LintSource =
			async view => {
				const {state} = view;
				const {doc} = state,
					diagnostics = await wikiLintSource(
						wikiLint,
						doc.toString(),
						view,
						doc,
					);
				syntaxTree(state).iterate({
					enter({name, from, to}) {
						if (hasTag(name, 'mw-unknown' as TagName)) {
							diagnostics.push({
								from,
								to,
								source: 'WikiLint',
								severity: 'warning',
								message: 'Unknown macro',
							});
						}
					},
				});
				return diagnostics;
			};
		return lintSource;
	};
