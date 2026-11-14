import {showPanel, EditorView} from '@codemirror/view';
import {
	setDiagnosticsEffect,
} from '@codemirror/lint';
import {gotoLine} from '@codemirror/search';
import elt from 'crelt';
import {menuRegistry} from './codemirror.js';
import {
	panelSelector,
	diagnosticSelector,
	actionSelector,
	bgDark,
} from './constants.js';
import {nextDiagnostic} from './lint.js';
import type {Extension, SelectionRange, Text} from '@codemirror/state';
import type {Diagnostic} from '@codemirror/lint';
import type {CodeMirror6} from './codemirror';
import type {
	ExtendedAction,
	LintSource,
} from './lintsource';

declare type Severity = 'error' | 'warning';

const statusSelector = '.cm-panel-status',
	workerSelector = '.cm-status-worker',
	errorSelector = '.cm-status-error',
	warningSelector = '.cm-status-warning',
	enabledSelector = '.cm-status-fix-enabled',
	disabledSelector = '.cm-status-fix-disabled',
	menuSelector = '.cm-status-fix-menu',
	menuHover = `${menuSelector}>div:hover`,
	messageSelector = '.cm-status-message',
	workerCls = 'cm-status-worker-enabled',
	lineCls = 'cm-status-line';

function getLintMarker(cm: CodeMirror6, severity: Severity): HTMLElement;
function getLintMarker(cm: CodeMirror6, severity: 'fix', menu?: HTMLElement): HTMLElement;
function getLintMarker(
	cm: CodeMirror6,
	severity: Severity | 'fix',
	menu?: HTMLElement,
): HTMLElement {
	const view = cm.view!;
	const marker = elt('div', {class: `cm-status-${severity}`}),
		icon = elt('div');
	if (severity === 'fix') {
		icon.className = disabledSelector.slice(1);
		marker.title = 'Fix all';
		marker.append(icon);
		if (menu) {
			marker.addEventListener('click', ({clientX, clientY}) => {
				if (icon.className === enabledSelector.slice(1)) {
					const {bottom, left} = view.dom.getBoundingClientRect();
					menu.style.bottom = `${bottom - clientY + 5}px`;
					menu.style.left = `${clientX - 20 - left}px`;
					menu.style.display = 'block';
					menu.focus();
				}
			});
		}
	} else {
		icon.className = `cm-lint-marker-${severity}`;
		marker.append(icon, elt('div', '0'));
		marker.addEventListener('click', () => {
			if (marker.parentElement?.classList.contains(workerCls)) {
				nextDiagnostic(cm);
				view.focus();
			}
		});
	}
	return marker;
}

const updateDiagnosticsCount = (diagnostics: readonly Diagnostic[], s: Severity, marker: HTMLElement): void => {
	marker.lastChild!.textContent = String(diagnostics.filter(({severity}) => severity === s).length);
};

const toggleClass = (classList: DOMTokenList, enabled: boolean): void => {
	classList.toggle(enabledSelector.slice(1), enabled);
	classList.toggle(disabledSelector.slice(1), !enabled);
};

const getDiagnostics = (all: readonly Diagnostic[], main: SelectionRange): Diagnostic[] =>
	all.filter(({from, to}) => from <= main.to && to >= main.from);

const updateDiagnosticMessage = (
	view: EditorView,
	allDiagnostics: readonly Diagnostic[],
	main: SelectionRange,
	msg: HTMLElement,
): void => {
	const diagnostics = getDiagnostics(allDiagnostics, main);
	if (diagnostics.length === 0) {
		msg.textContent = '';
	} else {
		const cmp: (a: Diagnostic, b: Diagnostic) => number = main.head === main.from
			? (a, b): number => Math.abs(a.from - main.from) - Math.abs(b.from - main.from)
				|| Math.abs(a.to - main.to) - Math.abs(b.to - main.to)
			: (a, b): number => Math.abs(a.to - main.to) - Math.abs(b.to - main.to)
				|| Math.abs(a.from - main.from) - Math.abs(b.from - main.from);
		diagnostics.sort(cmp);
		const diagnostic = diagnostics.find(({from, to}) => from <= main.head && to >= main.head) ?? diagnostics[0]!;
		if (diagnostic.renderMessage) {
			const rendered = diagnostic.renderMessage(view);
			if (rendered instanceof Element && rendered.classList.contains(diagnosticSelector.slice(1))) {
				msg.replaceChildren(...rendered.childNodes);
			} else {
				msg.replaceChildren(rendered);
			}
		} else {
			msg.textContent = diagnostic.message;
		}
		if (diagnostic.actions) {
			msg.append(...(diagnostic.actions as ExtendedAction[]).map(({name, tooltip, apply}) => {
				const button = elt('button', {type: 'button', class: actionSelector.slice(1)}, name);
				if (tooltip) {
					button.title = tooltip;
				}
				button.addEventListener('click', e => {
					e.preventDefault();
					apply(view, diagnostic.from, diagnostic.to);
				});
				return button;
			}));
		}
	}
};

const updateMenu = (
	cm: CodeMirror6,
	allDiagnostics: readonly Diagnostic[],
	main: SelectionRange,
	classList: DOMTokenList,
	optionAll: HTMLElement,
	menu?: HTMLElement,
	fixer?: LintSource['fixer'],
): void => {
	if (menu) {
		const actionable = menuRegistry.filter(({name, isActionable}) => cm.hasPreference(name) && isActionable(cm)),
			fixable = new Set(
				fixer && getDiagnostics(allDiagnostics, main).filter(
					({actions}) => actions?.some(({name}) => name === 'fix'
						|| name !== 'Fix: Stylelint' && name.startsWith('Fix:')),
				).map(({message}) => / \(([^()]+)\)$/u.exec(message)?.[1])
					.filter(message => message !== undefined),
			);
		if (actionable.length === 0 && fixable.size === 0) {
			toggleClass(classList, false);
			return;
		}
		toggleClass(classList, true);
		const actions = actionable.flatMap(({getItems}) => getItems(cm)),
			quickfix = [...fixable].map(rule => {
				const option = elt('div', `Fix all ${rule} problems`);
				option.dataset['rule'] = rule;
				return option;
			});
		if (fixable.size > 0) {
			quickfix.push(optionAll);
		}
		menu.replaceChildren(...actions, ...quickfix);
	}
};

const updatePosition = (doc: Text, {head, empty, from, to}: SelectionRange, position: HTMLElement): void => {
	const {number, from: f} = doc.lineAt(head);
	position.textContent = `${number}:${head - f}`;
	if (!empty) {
		position.textContent += ` (${to - from})`;
	}
};

export default (
	cm: CodeMirror6,
	fixer: LintSource['fixer'],
): Extension => [
	showPanel.of(view => {
		const {
			state: st,
			dom: editor,
		} = view;
		let diagnostics: readonly Diagnostic[] = [];
		let menu: HTMLElement | undefined;
		if (!st.readOnly && (fixer || menuRegistry.length > 0)) {
			menu = elt('div', {class: menuSelector.slice(1), tabIndex: -1});
			if (fixer) {
				menu.addEventListener('click', ({target}) => {
					if (target === menu) {
						return;
					}
					(async () => {
						const {doc} = view.state,
							oldStr = doc.toString(),
							output = await fixer(doc, (target as HTMLDivElement).dataset['rule']),
							newStr = doc.toString();
						if (oldStr === newStr && output !== doc.toString()) {
							view.dispatch({
								changes: {from: 0, to: doc.length, insert: output},
							});
						}
						view.focus();
					})();
				});
			}
			menu.addEventListener('focusout', () => {
				menu!.style.display = 'none';
			});
			editor.append(menu);
		}
		const error = getLintMarker(
				cm,
				'error',
			),
			warning = getLintMarker(
				cm,
				'warning',
			),
			fix = getLintMarker(cm, 'fix', menu),
			{classList} = fix.firstChild as HTMLDivElement,
			optionAll = elt('div', 'Fix all auto-fixable problems'),
			worker = elt(
				'div',
				{class: workerSelector.slice(1)},
				error,
				warning,
				fix,
			),
			message = elt('div', {class: messageSelector.slice(1)}),
			position = elt('div', {class: lineCls}),
			dom = elt(
				'div',
				{class: `${panelSelector.slice(1)} ${statusSelector.slice(1)}`},
				worker,
				message,
				position,
			);
		position.addEventListener('click', () => {
			gotoLine(view);
		});
		updatePosition(st.doc, st.selection.main, position);
		return {
			dom,
			update({state: {selection: {main}, doc}, transactions, docChanged, selectionSet}): void {
				for (const tr of transactions) {
					for (const effect of tr.effects) {
						if (!effect.is(setDiagnosticsEffect)) {
							continue;
						}
						diagnostics = effect.value;
						worker.classList.toggle(workerCls, diagnostics.length > 0);
						updateDiagnosticsCount(diagnostics, 'error', error);
						updateDiagnosticsCount(diagnostics, 'warning', warning);
						updateDiagnosticMessage(view, diagnostics, main, message);
						updateMenu(cm, diagnostics, main, classList, optionAll, menu, fixer);
					}
				}
				if (docChanged || selectionSet) {
					updateDiagnosticMessage(view, diagnostics, main, message);
					updateMenu(cm, diagnostics, main, classList, optionAll, menu, fixer);
					updatePosition(doc, main, position);
				}
			},
			destroy(): void {
				editor.querySelector(menuSelector)?.remove();
			},
		};
	}),
	EditorView.theme({
		[statusSelector]: {
			lineHeight: 1.4,
			'&>div': {
				padding: '0 .3em',
				display: 'table-cell',
			},
		},
		[workerSelector]: {
			WebkitUserSelect: 'none',
			userSelect: 'none',
			'--fix-icon': "url('data:image/svg+xml,"
				// eslint-disable-next-line @stylistic/max-len
				+ '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 20 20%22%3E'
				// eslint-disable-next-line @stylistic/max-len
				+ '%3Cpath d=%22M8 19a1 1 0 001 1h2a1 1 0 001-1v-1H8zm9-12a7 7 0 10-12 4.9S7 14 7 15v1a1 1 0 001 1h4a1 1 0 001-1v-1c0-1 2-3.1 2-3.1A7 7 0 0017 7%22/%3E'
				+ '%3C/svg%3E'
				+ "')",
			'&>*': {
				display: 'table-cell',
				whiteSpace: 'nowrap',
				'&>div': {
					display: 'inline-block',
					verticalAlign: 'middle',
					'&:first-child': {
						marginRight: '4px',
						width: '1em',
						height: '1em',
					},
				},
			},
		},
		[`${errorSelector},${warningSelector}`]: {
			paddingRight: '8px',
		},
		[`.${workerCls}`]: {
			[`& ${errorSelector}, & ${warningSelector}`]: {
				cursor: 'pointer',
			},
		},
		[`${disabledSelector},${enabledSelector}`]: {
			WebkitMaskImage: 'var(--fix-icon)',
			maskImage: 'var(--fix-icon)',
			WebkitMaskSize: '100%',
			maskSize: '100%',
			WebkitMaskRepeat: 'no-repeat',
			maskRepeat: 'no-repeat',
			WebkitMaskPosition: 'center',
			maskPosition: 'center',
		},
		[disabledSelector]: {
			backgroundColor: '#dadde3',
		},
		[enabledSelector]: {
			backgroundColor: '#ffce31',
			cursor: 'pointer',
		},
		[menuSelector]: {
			display: 'none',
			position: 'absolute',
			zIndex: 301,
			border: '1px solid #ddd',
			borderRadius: '2px',
			outline: 'none',
			whiteSpace: 'nowrap',
			'&>div': {
				padding: '1px 5px',
				cursor: 'pointer',
			},
		},
		[messageSelector]: {
			borderStyle: 'solid',
			borderWidth: '0 1px',
			width: '100%',
			[`& ${actionSelector}`]: {
				paddingTop: 0,
				paddingBottom: 0,
			},
		},
		[`.${lineCls}`]: {
			cursor: 'pointer',
			whiteSpace: 'nowrap',
		},
		[diagnosticSelector]: {
			cursor: 'pointer',
		},
	}),
	EditorView.baseTheme({
		'&light': {
			[`& ${menuSelector}`]: {
				backgroundColor: '#f5f5f5',
				boxShadow: '0 2px 2px 0 rgb(0,0,0,.25)',
			},
			[`& ${menuHover}`]: {
				backgroundColor: '#e2f2ff',
			},
			[`& ${messageSelector}`]: {
				borderColor: '#c8ccd1',
			},
		},
		'&dark': {
			[`& ${menuSelector}`]: {
				backgroundColor: '#252a33',
			},
			[`& ${menuHover}`]: {
				backgroundColor: bgDark,
			},
			[`& ${messageSelector}`]: {
				borderColor: '#000',
			},
		},
	}),
];
