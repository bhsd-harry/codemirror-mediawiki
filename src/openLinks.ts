import {EditorView, Decoration} from '@codemirror/view';
import {StateEffect, StateField} from '@codemirror/state';
import {ensureSyntaxTree} from '@codemirror/language';
import {decodeHTML} from '@bhsd/browser';
import {hasTag, getTypes} from './config.js';
import {
	isMac,
	linkCls,
	linkMark,
	mwSelector,
} from './constants.js';
import {commentTypes, getNeighborSelector} from './util.js';
import type {Extension, EditorState} from '@codemirror/state';
import type {DecorationSet} from '@codemirror/view';
import type {SyntaxNode} from '@lezer/common';
import type {} from 'types-mediawiki';
import type {CodeMirror6} from './codemirror.js';
import type {TitleParser} from './token.js';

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
	links = ['extlink-protocol', 'extlink', 'free-extlink-protocol', 'free-extlink', 'magic-link'],
	pagename = '.pagename',
	wikiLinks = /* #__PURE__ */ (() => [
		'template-name',
		'link-pagename',
		'link-pagename+.link-tosection',
		'file-pagename',
		`parserfunction${pagename}`,
		`exttag-attribute-value${pagename}`,
		`file-text${pagename}`,
	])(),
	activeStyle = {color: 'var(--cm-active)', textDecorationColor: 'currentcolor'},
	openLinksCls = 'cm-open-links',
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
	view.dom.classList.toggle(openLinksCls, toggle);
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
 * @test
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
 * @test
 */
export const getLinkParser = (
	isbnParser?: ISBNParser,
	titleParser?: TitleParser,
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
		} else if (titleParser && hasTag(types, 'pagename')) {
			return str
				? titleParser(state, node)?.page
				: [from, hasTag(nextSibling?.name, 'linkTosection') ? nextSibling!.to : to];
		}
		return undefined;
	}) as LinkParser;

export const getOpenLinksExtension = (
	linkParser: LinkParser,
	selectors: string[] = [],
): Extension => {
	const selector = [...selectors, `.${linkCls}>span`].map(sel => `& ${sel}`).join();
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
			keydown(e, view) {
				if (e.key === key) {
					toggleOpenLinks(view, true);
				}
			},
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
					|| getComputedStyle(e.target as HTMLElement).textDecorationLine !== 'underline'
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
				[selector]: activeStyle,
			},
			[`&.${openLinksCls}`]: {
				[selector]: {
					cursor: 'pointer',

					'&:hover': activeStyle,
				},
			},
		}),
	];
};

export const openLinks = (
	articlePath?: string,
) => (
	cm: CodeMirror6,
): Extension => {
	const {langConfig} = cm,
		titleParser = langConfig?.titleParser,
		linkParserForComment = getLinkParserForComment(cm);
	const linkParser = getLinkParser(
		getISBNParser(
			articlePath || langConfig?.articlePath,
		),
		titleParser,
	);
	return [
		getOpenLinksExtension(
			((state, posAndSide, str) => {
				const {pos} = posAndSide,
					node = ensureSyntaxTree(state, pos)?.resolve(pos, 0);
				if (hasTag(node?.name, 'comment')) {
					return linkParserForComment(state, posAndSide, str as true);
				}
				return linkParser(state, posAndSide, str as true);
			}) as LinkParser,
			// eslint-disable-next-line unicorn/no-unsafe-string-replacement
			[...links, ...titleParser ? wikiLinks : []].map(type => `.${type}`.replaceAll('.', mwSelector)),
		),
		...titleParser
			? [
				EditorView.theme({
					[`&.${openLinksCls}`]: {
						[getNeighborSelector('link-', 'pagename', 'tosection')]: activeStyle,
					},
				}),
			]
			: [],
	];
};

const getLinkParserForComment = ({decorationPlugins, view}: CodeMirror6): LinkParser => ((state, {pos}, str) => {
	for (const decorationPlugin of decorationPlugins) {
		let link: string | [number, number] | undefined;
		view?.plugin(decorationPlugin)?.decorations.between(pos, pos, (from, to, value) => {
			if (value === linkMark) {
				if (str) {
					link = state.sliceDoc(from, to);
					const isTemplate = /^\{\{.+\}\}$/u.test(link);
					if (isTemplate || /^\[\[.+\]\]$/u.test(link)) {
						link = mw.Title.newFromText(link.slice(2, -2), isTemplate ? 10 : 0)!
							.getUrl();
					}
				} else {
					link = [from, to];
				}
			}
		});
		if (link !== undefined) {
			return link;
		}
	}
	return undefined;
}) as LinkParser;

export const openLinksForOthers = (cm: CodeMirror6): Extension => {
	const linkParser = getLinkParserForComment(cm);
	return getOpenLinksExtension(((state, posAndSide, str) => {
		const {langConfig} = cm,
			{pos} = posAndSide,
			node = ensureSyntaxTree(state, pos)?.resolve(pos, 0);
		if (langConfig?.titleParser && node?.name === 'string') {
			return langConfig.titleParser(state, node)?.[str ? 'page' : 'range'];
		} else if (commentTypes.test(node?.name ?? '')) {
			return linkParser(state, posAndSide, str as true);
		}
		return undefined;
	}) as LinkParser);
};
