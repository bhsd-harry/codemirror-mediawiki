import {EditorSelection} from '@codemirror/state';
import {indentMore, indentLess} from '@codemirror/commands';
import {getLSP} from '@bhsd/browser';
import {baseData} from './constants.js';
import {
	replaceSelections,
} from './codemirror.js';
import {
	sliceDoc,
	toConfigGetter,
	updateCDN,
} from './util.js';
import type {EditorView, Command, KeyBinding} from '@codemirror/view';
import type {SelectionRange} from '@codemirror/state';
import type {ConfigGetter} from '@bhsd/browser';
import type {ConfigData} from 'wikiparser-node';

const entity = new Map([
	['"', 'quot'],
	["'", 'apos'],
	['<', 'lt'],
	['>', 'gt'],
	['&', 'amp'],
	[' ', 'nbsp'],
]);

/**
 * 根据函数转换选中文本
 * @param func 转换函数
 * @param cmd 原命令
 */
const convert = (func: (str: string) => string, cmd: Command): Command => (view): boolean => {
	if (view.state.selection.ranges.some(({empty}) => !empty)) {
		replaceSelections(view, func);
		return true;
	}
	return cmd(view);
};

/**
 * 转义HTML
 * @param str 输入字符串
 */
export const escapeHTML = (str: string): string => [...str].map(c => {
		if (entity.has(c)) {
			return `&${entity.get(c)};`;
		}
		const code = c.codePointAt(0)!;
		return code < 256 ? `&#${code};` : `&#x${code.toString(16)};`;
	}).join(''),

	/**
	 * 转义URI
	 * @param str 输入字符串
	 */
	escapeURI = (str: string): string => {
		if (str.includes('%')) {
			try {
				return decodeURIComponent(str);
			} catch {}
		}
		return encodeURIComponent(str);
	},

	/**
	 * 使用魔术字转义选中文本
	 * @param view
	 * @param lsp LSP实例
	 */
	escapeWiki = async (view: EditorView, lsp: Exclude<ReturnType<typeof getLSP>, undefined>): Promise<void> => {
		const {state} = view,
			{doc, selection: {ranges}} = state,
			oldDoc = doc.toString(),
			replacements = new WeakMap<SelectionRange, string | undefined>();
		for (const range of ranges) {
			// oxlint-disable-next-line no-await-in-loop
			const [action] = await lsp.provideRefactoringAction(sliceDoc(state, range));
			replacements.set(range, action?.edit!.changes!['']![0]!.newText);
		}
		if (view.state.doc.toString() !== oldDoc) {
			return;
		}
		view.dispatch(state.changeByRange(range => {
			const insert = replacements.get(range);
			return insert === undefined
				? {range}
				: {
					range: EditorSelection.range(range.from, range.from + insert.length),
					changes: {from: range.from, to: range.to, insert},
				};
		}));
	};

const escapeWikiCommand = (view: EditorView, getConfig?: ConfigGetter): boolean => {
	const lsp = getLSP(
		view,
		true,
		{getConfig, cdn: baseData.CDN},
	);
	if (lsp && 'provideRefactoringAction' in lsp && view.state.selection.ranges.some(({empty}) => !empty)) {
		void escapeWiki(view, lsp);
		return true;
	}
	return false;
};

/**
 * Get the [escape](https://github.com/bhsd-harry/codemirror-mediawiki/tree/wikitext#escapekeymap)
 * key bindings for Wikitext.
 * @param configData [WikiParser-Node](https://www.npmjs.com/package/wikiparser-node) configuration data.
 * @param cdn [jsDelivr CDN](https://www.jsdelivr.com/network), defaulting to `https://fastly.jsdelivr.net`
 */
export default (
	configData: ConfigData,
	cdn?: string,
): KeyBinding[] => {
	updateCDN(cdn);
	return [
		{key: 'Mod-[', run: convert(escapeHTML, indentLess)},
		{key: 'Mod-]', run: convert(escapeURI, indentMore)},
		{
			key: 'Mod-\\',
			run(view): boolean {
				return escapeWikiCommand(
					view,
					toConfigGetter(
						configData,
					),
				);
			},
		},
	];
};
