import {EditorView, Decoration} from '@codemirror/view';
import {StateEffect, StateField} from '@codemirror/state';
import {ensureSyntaxTree} from '@codemirror/language';
import {decodeHTML} from '@bhsd/browser';
import {hasTag, getTypes} from './config.js';
import {
	isMac,
} from './constants.js';
import type {Extension, EditorState} from '@codemirror/state';
import type {DecorationSet} from '@codemirror/view';
import type {SyntaxNode} from '@lezer/common';
import type {ConfigData} from 'wikiparser-node';

declare type ISBNParser = (link: string) => string;
declare type ActiveRange = readonly [number, number];
declare interface ActiveRangeSet extends DecorationSet {
	activeRange?: ActiveRange;
}
declare interface Pos {
	pos: number;
	assoc: 1 | -1;
}
declare interface LinkParser {
	(state: EditorState, posAndSide: Pos, string: true): string | undefined;
	(state: EditorState, posAndSide: Pos, string?: false): ActiveRange | undefined;
}

const modKey = isMac ? 'metaKey' : 'ctrlKey',
	key = isMac ? 'Meta' : 'Control',
	activeLinkCls = 'cm-active-link',
	activeLink = Decoration.mark({class: activeLinkCls}),
	openLinksEffect = StateEffect.define<Pos | null>(),
	frames = new WeakMap<EditorView, number | undefined>();

const cancelFrame = (view: EditorView): void => {
	const frame = frames.get(view);
	if (frame) {
		cancelAnimationFrame(frame);
	}
};

const toggleOpenLinks = (view: EditorView, toggle = false, e?: MouseEvent): void => {
	if (!toggle) {
		cancelFrame(view);
		view.dispatch({effects: openLinksEffect.of(null)});
	} else if (e) {
		view.dispatch({effects: openLinksEffect.of(view.posAndSideAtCoords(e))});
	}
};

const wrapURL = (state: EditorState, range: ActiveRange, str?: boolean): string | ActiveRange => {
	if (!str) {
		return range;
	}
	const url = state.sliceDoc(...range).replaceAll(/<!--.*?(?:$|-->)/gsu, '')
		.replaceAll(/&(?:[a-z\d]+|#\d+|#x[a-f\d]+);/giu, p => decodeHTML(p));
	return url.startsWith('//') ? location.protocol + url : url;
};

/**
 * @implements
 */
export const getISBNParser = (articlePath?: string): ISBNParser | undefined => articlePath
	? (link: string): string => {
		const page = `Special:Booksources/${
			link.slice(4).replaceAll(/[\p{Zs}\t-]/gu, '')
				.replace(/x$/u, 'X')
		}`;
		return articlePath.includes('$1')
			? articlePath.replace('$1', () => page)
			: articlePath + (articlePath.endsWith('/') ? '' : '/') + page;
	}
	: undefined;

const endOfExtlink = (node: SyntaxNode): number => {
	let cur = node,
		last = node;
	while (cur.nextSibling) {
		cur = cur.nextSibling;
		const types = getTypes(cur.name);
		if (hasTag(types, ['extlink', 'freeExtlink'])) {
			last = cur;
		} else if (!hasTag(types, 'comment')) {
			break;
		}
	}
	return last.to;
};

/**
 * @ignore
 */
export const getLinkParser = (
	isbnParser?: ISBNParser,
): LinkParser =>
	((state, {pos, assoc}, str) => {
		const tree = ensureSyntaxTree(state, pos);
		if (!tree) {
			return undefined;
		}
		let node = tree.resolve(pos, assoc);
		if (hasTag(node.name, 'linkTosection')) {
			node = node.prevSibling!;
		}
		const {name, from, to, nextSibling} = node,
			types = getTypes(name);
		let {prevSibling} = node;
		if (hasTag(types, ['extlinkProtocol', 'freeExtlinkProtocol'])) {
			return wrapURL(state, [from, endOfExtlink(nextSibling!)], str);
		} else if (hasTag(types, ['extlink', 'freeExtlink'])) {
			while (!hasTag(prevSibling!.name, ['extlinkProtocol', 'freeExtlinkProtocol'])) {
				({prevSibling} = prevSibling!);
			}
			return wrapURL(state, [prevSibling!.from, endOfExtlink(node)], str);
		} else if (hasTag(types, 'magicLink')) {
			const link = state.sliceDoc(from, to);
			if (link.startsWith('ISBN')) {
				return isbnParser && (str ? isbnParser(link) : [from, to]);
			} else if (!str) {
				return [from, to];
			}
			return link.startsWith('RFC')
				? `https://datatracker.ietf.org/doc/html/rfc${link.slice(3).trim()}`
				: `https://pubmed.ncbi.nlm.nih.gov/${link.slice(4).trim()}`;
		}
		return undefined;
	}) as LinkParser;

export const getOpenLinksExtension = (
	linkParser: LinkParser,
): Extension => {
	return [
		StateField.define<ActiveRangeSet>({
			create() {
				return Decoration.none;
			},
			update(deco, {effects, state, docChanged}) {
				if (docChanged) {
					return Decoration.none;
				}
				for (const effect of effects) {
					if (effect.is(openLinksEffect)) {
						const {value} = effect;
						if (!value) {
							return Decoration.none;
						}
						const {pos, assoc} = value,
							{activeRange} = deco;
						if (
							activeRange
							&& (activeRange[0] < pos || assoc === 1 && activeRange[0] === pos)
							&& (activeRange[1] > pos || assoc === -1 && activeRange[1] === pos)
						) {
							return deco;
						}
						const range = linkParser(state, value);
						if (range) {
							const set: ActiveRangeSet = Decoration.set(activeLink.range(...range));
							set.activeRange = range;
							return set;
						}
						return Decoration.none;
					}
				}
				return deco;
			},
			compare(a, b) {
				return a.activeRange?.[0] === b.activeRange?.[0] && a.activeRange?.[1] === b.activeRange?.[1];
			},
			provide(f) {
				return EditorView.decorations.from(f);
			},
		}),
		EditorView.domEventHandlers({
			keyup(e, view) {
				if (e.key === key) {
					toggleOpenLinks(view);
				}
			},
			mousemove(e, view) {
				cancelFrame(view);
				frames.set(
					view,
					requestAnimationFrame(() => {
						toggleOpenLinks(view, e[modKey], e);
					}),
				);
			},
			mousedown(e, view) {
				if (
					e.button !== 0
					|| !e[modKey]
				) {
					return undefined;
				}
				const posAndSide = view.posAndSideAtCoords(e),
					url = posAndSide && linkParser(view.state, posAndSide, true);
				if (url) {
					open(url, '_blank', 'noreferrer');
					return true;
				}
				return undefined;
			},
		}),
		EditorView.theme({
			[`.${activeLinkCls}`]: {
				cursor: 'pointer',
			},
		}),
	];
};

/**
 * Get the [openLinks](https://github.com/bhsd-harry/codemirror-mediawiki/tree/wikitext#openlinks)
 * extension for Wikitext.
 * @param configData [WikiParser-Node](https://www.npmjs.com/package/wikiparser-node) configuration data.
 * @since 0.2.0
 */
export const openLinks = (
	configData: ConfigData,
): Extension => {
	const linkParser = getLinkParser(
		getISBNParser(
			configData.articlePath,
		),
	);
	return [
		getOpenLinksExtension(
			((state, posAndSide, str) => {
				return linkParser(state, posAndSide, str as true);
			}) as LinkParser,
		),
	];
};
