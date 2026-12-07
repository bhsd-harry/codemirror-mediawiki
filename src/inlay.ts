import {StateField, StateEffect} from '@codemirror/state';
import {Decoration, EditorView, WidgetType, ViewPlugin} from '@codemirror/view';
import {getLSP} from '@bhsd/browser';
import elt from 'crelt';
import {baseData} from './constants.js';
import {
	posToIndex,
	toConfigGetter,
} from './util.js';
import type {DecorationSet, ViewUpdate} from '@codemirror/view';
import type {Extension} from '@codemirror/state';
import type {InlayHint} from 'vscode-languageserver-types';
import type {CodeMirror6} from './codemirror.js';

declare interface InlayHintEffect {
	inlayHints: InlayHint[] | undefined;
	text: string;
}

const cls = 'cm-inlay-hint';

class InlayHintWidget extends WidgetType {
	declare label;

	constructor(label: string) {
		super();
		this.label = label;
	}

	toDOM(): HTMLElement {
		return elt('span', {class: cls}, this.label);
	}
}

const stateEffect = StateEffect.define<InlayHintEffect>();

const update = async ({view, docChanged}: Pick<ViewUpdate, 'view' | 'docChanged'>): Promise<void> => {
	if (docChanged) {
		const text = view.state.doc.toString();
		view.dispatch({
			effects: stateEffect.of({
				text,
				inlayHints: await getLSP(view)?.provideInlayHints(text),
			}),
		});
	}
};

export default (
	articlePath?: string,
) => (
	cm: CodeMirror6,
): Extension => {
	return [
		StateField.define<DecorationSet>({
			create() {
				return Decoration.none;
			},
			update(deco, {state: {doc}, effects}) {
				const str = doc.toString();
				for (const effect of effects) {
					if (effect.is(stateEffect)) {
						const {text, inlayHints} = effect.value;
						if (str === text) {
							return inlayHints
								? Decoration.set(
									inlayHints.map(({position, label}) => Decoration.widget({
										widget: new InlayHintWidget(label as string),
									}).range(posToIndex(doc, position))),
									true,
								)
								: Decoration.none;
						}
					}
				}
				return deco;
			},
			provide(f) {
				return EditorView.decorations.from(f);
			},
		}),
		ViewPlugin.define(view => {
			const timer = setInterval(() => {
				if (
					getLSP(
						view,
						false,
						{
							getConfig: toConfigGetter(
								cm.getWikiConfig,
								articlePath,
							),
							cdn: baseData.CDN,
						},
					)
				) {
					clearInterval(timer);
					void update({view, docChanged: true});
				}
			}, 100);
			return {
				update,
				destroy(): void {
					clearInterval(timer);
				},
			};
		}),
		EditorView.theme({
			[`.${cls}`]: {
				color: '#969696',
				fontStyle: 'italic',
				WebkitUserSelect: 'none',
				userSelect: 'none',
			},
		}),
	];
};
