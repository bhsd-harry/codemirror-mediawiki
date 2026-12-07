import {Decoration, EditorView} from '@codemirror/view';
import {StateField} from '@codemirror/state';
import {ensureSyntaxTree, syntaxTree} from '@codemirror/language';
import {voidHtmlTags, selfClosingTags, hasTag} from './config.js';
import {matchingCls, nonmatchingCls} from './constants.js';
import {sliceDoc, pushDecoration} from './util.js';
import type {DecorationSet} from '@codemirror/view';
import type {EditorState, Range} from '@codemirror/state';
import type {MatchResult} from '@codemirror/language';
import type {SyntaxNode} from '@lezer/common';
import type {TagName} from './config.js';

declare type TagType = 'ext' | 'html';

/** @test */
export class WikiTag {
	declare readonly type;
	declare readonly name;
	declare readonly first;
	declare readonly last;
	declare readonly state;

	get closing(): boolean {
		return isClosing(this.first, this.type, this.state, true);
	}

	get selfClosing(): boolean {
		return voidHtmlTags.includes(this.name)
			|| (this.type === 'ext' || selfClosingTags.includes(this.name))
			&& isClosing(this.last, this.type, this.state);
	}

	get from(): number {
		const {first: {from, to}, state} = this;
		return from + state.sliceDoc(from, to).lastIndexOf('<');
	}

	get to(): number {
		const {last: {from, to}, state} = this;
		return from + state.sliceDoc(from, to).indexOf('>') + 1;
	}

	get tag(): {from: number, to: number} {
		const from = this.from + (this.closing ? 2 : 1);
		return {from, to: from + this.name.length};
	}

	constructor(type: TagType, name: string, first: SyntaxNode, last: SyntaxNode, state: EditorState) {
		this.type = type;
		this.name = name;
		this.first = first;
		this.last = last;
		this.state = state;
	}
}

const isTag = ({name}: SyntaxNode): boolean => /-(?:ext|html)tag-(?!bracket)/u.test(name),
	isTagName = ({name}: SyntaxNode): boolean => hasTag(name, ['exttagName', 'htmltagName']),
	isTagComponent = (s: string) => ({name}: SyntaxNode, type: TagType): boolean =>
		hasTag(name, `${type === 'ext' ? 'ext' : 'html'}tag${s}` as TagName),
	isBracket = isTagComponent('Bracket'),
	isName = isTagComponent('Name'),
	isClosing = (node: SyntaxNode, type: TagType, state: EditorState, first?: boolean): boolean => isBracket(node, type)
		&& sliceDoc(state, node)[first ? 'endsWith' : 'startsWith']('/'),
	getName = (state: EditorState, node: SyntaxNode): string => sliceDoc(state, node).trim().toLowerCase();

/**
 * 获取标签信息，破损的HTML标签会返回`null`
 * @param state
 * @param node 语法树节点
 * @test
 */
export const getTag = (state: EditorState, node: SyntaxNode): WikiTag | null => {
	if (!isTag(node)) {
		return null;
	}
	const type = node.name.includes('exttag') ? 'ext' : 'html';
	let {nextSibling, prevSibling} = node,
		nameNode = isName(node, type) ? node : null;
	while (nextSibling && !isBracket(nextSibling, type)) {
		({nextSibling} = nextSibling);
	}
	if (
		!nextSibling
		|| isBracket(nextSibling, type) && state.sliceDoc(nextSibling.from, nextSibling.from + 1) === '<'
	) {
		return null;
	}
	while (prevSibling && !isBracket(prevSibling, type)) {
		nameNode ??= isName(prevSibling, type) ? prevSibling : null;
		({prevSibling} = prevSibling);
	}
	const name = getName(state, nameNode!);
	return new WikiTag(type, name, prevSibling!, nextSibling, state);
};

/**
 * 搜索匹配的标签
 * @param state
 * @param origin 起始标签
 */
export const searchTag = (state: EditorState, origin: WikiTag): WikiTag | null => {
	const {type, name, closing} = origin,
		siblingGetter = closing ? 'prevSibling' : 'nextSibling',
		endGetter = closing ? 'first' : 'last';
	let stack = closing ? -1 : 1,
		sibling = origin[endGetter][siblingGetter];
	while (sibling) {
		if (isName(sibling, type) && getName(state, sibling) === name) {
			const tag = getTag(state, sibling);
			if (tag) {
				if (tag.closing) {
					stack--;
				} else {
					stack += tag.selfClosing ? 0 : 1;
				}
				if (stack === 0) {
					return tag;
				}
				sibling = tag[endGetter];
			}
		}
		sibling = sibling[siblingGetter];
	}
	return null;
};

/**
 * 匹配标签
 * @param state
 * @param pos 位置
 * @test
 */
export const matchTag = (state: EditorState, pos: number): MatchResult | null => {
	const tree = ensureSyntaxTree(state, pos);
	if (!tree) {
		return null;
	}
	let node = tree.resolveInner(pos, -1);
	if (node.to === pos && !isTagName(node)) {
		node = tree.resolveInner(pos, 1);
	}
	if (!isTagName(node)) {
		return null;
	}
	const start = getTag(state, node);
	if (!start) {
		return null;
	} else if (start.selfClosing) {
		return {matched: true, start: start.tag};
	}
	const end = searchTag(state, start);
	return end ? {matched: true, start: start.tag, end: end.tag} : {matched: false, start: start.tag};
};

const matchingTag = /* #__PURE__ */ Decoration.mark({class: matchingCls}),
	nonmatchingTag = /* #__PURE__ */ Decoration.mark({class: nonmatchingCls});

const tagMatchingState = /* #__PURE__ */ StateField.define<DecorationSet>({
	create() {
		return Decoration.none;
	},
	update(deco, {docChanged, selection, state, startState}) {
		if (!docChanged && !selection && syntaxTree(state) === syntaxTree(startState)) {
			return deco;
		}
		const decorations: Range<Decoration>[] = [];
		for (const range of state.selection.ranges) {
			if (range.empty) {
				const match = matchTag(state, range.head);
				if (match) {
					const mark = match.matched ? matchingTag : nonmatchingTag,
						{start, end} = match;
					pushDecoration(decorations, mark, start);
					if (end) {
						pushDecoration(decorations, mark, end);
					}
				}
			}
		}
		return Decoration.set(decorations, true);
	},
	provide(f) {
		return EditorView.decorations.from(f);
	},
});

export default tagMatchingState;
