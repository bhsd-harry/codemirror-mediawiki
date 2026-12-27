import {CDN as baseCDN, isGlobal} from '@bhsd/browser';
import elt from 'crelt';
import {StateEffect} from '@codemirror/state';
import {keymap, tooltips} from '@codemirror/view';
import {CodeMirror6} from '../src/codemirror';
import {baseData, isWMF} from '../src/constants';
import {
	registerCSS,
	registerHTML,
	registerJSON,
	registerJSONC,
	registerJavaScript,
	registerLua,
	registerMediaWiki,
	registerVue,
	registerTheme,
	nord,
} from '../src/index';
import {jsConfig} from '../src/linter';
import {tagModes} from '../src/static';
import {sliceDoc} from '../src/util';
import {getStringOffsetFull} from '../src/lua';
import {getMwConfig, getParserConfig} from './config';
import {
	preferenceId,
	indentKey,
	colKey,
	themeKey,
	RuleState,
	curVersion,
	languageFallbacks,
	hook,
	settingHook,
	linterHook,
	linterMap,
} from './constants';
import escape from './escape';
import {
	getParsoidLintSource,
	getTemplateDataLintSource,
	getTemplateStylesLintSource,
	getScribuntoLintSource,
	getPeastLintSource,
} from './lintsource';
import {msg} from './msg';
import {getTitleParser} from './openLinks';
import {prefs, useMonaco, wikilint, codeConfigs, loadJSON, openPreference} from './preference';
import prepareSuggest from './suggest';
import {textSelection, monacoTextSelection} from './textSelection';
import {instances, templateData} from './util';
import wikiEditor, {toggleButton, setButtonActive, getGroup} from './wikiEditor';
import type {Linter} from 'eslint';
import type {Config} from 'stylelint';
import type {editor} from 'monaco-editor';
import type {ConfigData} from 'wikiparser-node';
import type {Option, LiveOption, IWikitextModel} from '@bhsd/cm-util';
import type {Dialect, ReplaceFunction} from '../src/codemirror';
import type {LintSources, LintSource} from '../src/lintsource';
import type {MwConfig, TitleParser} from '../src/token';
import type {CodeMirror as CodeMirrorBase, CodeMirrorOptions} from '../src/mwConfig';

/** Extension:CodeMirror */
declare interface ExtCodeMirror {
	textarea: HTMLTextAreaElement;
	destroy(): void;
}

registerCSS();
registerHTML();
registerJSON();
registerJSONC();
registerJavaScript();
registerLua();
registerMediaWiki(undefined, isWMF);
registerVue();
registerTheme('dark', nord);

const cmLinters = new Map<string, LintSources | undefined>(),
	langMap = new Map([
		['sanitized-css', 'css'],
		['js', 'javascript'],
		['scribunto', 'lua'],
		['wikitext', 'mediawiki'],
		['proofread-page', 'mediawiki'],
	]),
	monacoPrefLangs = new Map([
		['mediawiki', 'wiki'],
		['jsonc', 'json'],
	]),
	monacoLangs = new Map([
		['mediawiki', 'wikitext'],
		['plain', 'plaintext'],
		['jsonc', 'json'],
	]),
	monacoThemes = new Map([
		['light', 'light-plus'],
		['dark', 'monokai'],
	]),
	cmAvail: [string, keyof editor.IEditorOptions | (keyof editor.IEditorOptions)[], unknown, unknown][] = [
		['allowMultipleSelections', 'multiCursorLimit', 1, undefined],
		['autocompletion', 'quickSuggestions', false, true],
		['blockCursor', 'cursorStyle', 'line', 'block'],
		['bracketMatching', 'matchBrackets', 'never', 'always'],
		['closeBrackets', ['autoClosingBrackets', 'autoClosingQuotes'], 'never', 'always'],
		['codeFolding', 'folding', false, true],
		['colorPicker', 'colorDecorators', false, true],
		['highlightActiveLine', 'renderLineHighlight', 'gutter', 'all'],
		['highlightSelectionMatches', 'occurrencesHighlight', 'off', 'singleFile'],
		['highlightSpecialChars', 'renderControlCharacters', false, true],
		['highlightWhitespace', 'renderWhitespace', 'selection', 'all'],
		['indentGuide', 'guides', {indentation: false}, {indentation: true}],
		['inlayHints', 'inlayHints', {enabled: 'offUnlessPressed'}, {enabled: 'onUnlessPressed'}],
		['openLinks', 'links', false, true],
		['scrollPastEnd', 'scrollBeyondLastLine', false, true],
		['signatureHelp', 'parameterHints', {enabled: false}, undefined],
		['stickyScroll', 'stickyScroll', {enabled: false}, undefined],
	],
	{documentElement} = document,
	userModuleRegex = new RegExp(
		String.raw`^User:[^/]+/(?:common|global|${mw.config.get('skin')})\.js$`,
		'u',
	),
	mwHook = mw.hook<ExtCodeMirror[]>('ext.CodeMirror.ready'),
	monacoHook = mw.hook<string[]>(linterHook),
	mediaQuery = matchMedia('(prefers-color-scheme: dark)');

/**
 * 自动设置主题
 * @param cm CodeMirror 实例
 */
const setTheme = (cm: CodeMirror): void => {
	const isDark = documentElement.classList.contains('skin-theme-clientpref-night')
		|| documentElement.classList.contains('skin-theme-clientpref-os') && mediaQuery.matches
		|| documentElement.classList.contains('dark'); // Moeskin
	cm.setTheme(isDark ? 'dark' : 'light', true);
};

/**
 * 获取主题变更 MutationObserver
 * @param cm CodeMirror 实例
 */
const getObserver = (cm: CodeMirror): MutationObserver => new MutationObserver(() => {
	setTheme(cm);
});

/**
 * 获取全部 LintSource
 * @param lang 语言
 * @param linter 基础 LintSource
 * @param more 基于 API 的 LintSource
 */
const getLintSources = (
	lang: 'mediawiki' | 'lua' | 'css' | 'javascript',
	linter: LintSource | undefined,
	more: [LintSource, ...LintSource[]],
): LintSources => {
	const lintersources: LintSources = linter ? [linter, ...more] : more;
	cmLinters.set(lang, lintersources);
	return lintersources;
};

/**
 * 判断是否为 ResourceLoader 模块
 * @param title 标题
 * @param ns 命名空间
 */
const isRLModule = (title: string, ns = 2): boolean =>
	ns === 8 || ns === 2300 || ns === 2 && userModuleRegex.test(title);

/**
 * 判断是否为普通编辑器
 * @param textarea 文本框
 */
const isEditor = (textarea: HTMLTextAreaElement): boolean => !textarea.closest(`#${preferenceId}`);

/**
 * 判断是否非文档页面
 * @param page 页面标题
 */
const notDoc = (page?: string): boolean => !page?.endsWith('/doc');

/**
 * 抛出重复初始化错误
 * @throws `RangeError` 重复初始化
 */
const throwInitError = (): never => {
	throw new RangeError('The textarea has already been replaced by CodeMirror.');
};

/** 专用于MW环境的 CodeMirror 6 编辑器 */
export class CodeMirror extends CodeMirror6 implements CodeMirrorBase {
	static readonly version = curVersion;
	static readonly instances = instances;
	declare static monacoVersion: string | undefined;

	declare ns;
	declare page;
	declare $textarea;
	#visible = true;
	#container: HTMLElement | undefined;
	#model: IWikitextModel | undefined;
	#editor: editor.IStandaloneCodeEditor | undefined;
	#init: Promise<void> | undefined;
	#handler: ((obj: ExtCodeMirror) => void) | undefined;
	#monacoHandler: ((key: string) => void) | undefined;
	#observer: MutationObserver | undefined;
	#syncTimer: number | undefined;
	#theme = 'monokai';
	#listener: (() => void) | undefined = () => {
		setTheme(this);
	};

	override get visible(): boolean {
		return this.#visible && this.textarea.isConnected;
	}

	get model(): IWikitextModel | undefined {
		return this.#model;
	}

	get editor(): editor.IStandaloneCodeEditor | undefined {
		return this.#editor;
	}

	get $toolbar(): JQuery | undefined {
		return (this.$textarea.data('wikiEditorContext') as WikiEditorContext | undefined)
			?.modules.toolbar.$toolbar;
	}

	/**
	 * @param textarea 文本框
	 * @param lang 语言
	 * @param config 语言设置
	 * @param isCM 是否使用 CodeMirror
	 * @param ns 命名空间
	 * @param page 页面标题
	 * @param theme 主题
	 */
	constructor(
		textarea: HTMLTextAreaElement,
		lang?: string,
		config?: unknown,
		isCM = true,
		ns?: number,
		page = mw.config.get('wgPageName'),
		theme?: string,
	) {
		if (instances.get(textarea)) {
			throwInitError();
		}
		const handler = (obj: ExtCodeMirror): void => {
			if (obj.textarea === textarea) {
				obj.destroy();
			}
		};
		mwHook.add(handler);
		super(textarea, lang, config, false);
		this.ns = ns;
		this.page = page;
		this.$textarea = $(textarea);
		this.#handler = handler;
		instances.set(textarea, this);
		if (theme) {
			this.setTheme(theme);
		}
		this.initialize(config, !isCM);
		if (isEditor(textarea)) {
			mw.hook<this[]>(hook).fire(this);
			if (textarea.id === 'wpTextbox1') {
				textarea.form?.addEventListener('submit', () => {
					const scrollTop = document.querySelector<HTMLInputElement>('#wpScrolltop');
					if (scrollTop && this.view && this.#visible) {
						scrollTop.value = String(this.view.scrollDOM.scrollTop);
					}
				});
			}
		} else {
			mw.hook<this[]>(settingHook).fire(this);
		}
	}

	/**
	 * 更新基于API的自动补全设置
	 * @param config 语言设置
	 */
	#setLangConfig(config: MwConfig): void {
		if (this.lang !== 'json') {
			mw.loader.load('mediawiki.Title');
		}
		if (this.lang === 'mediawiki') {
			this.langConfig = $.extend(
				true,
				{
					titleParser: getTitleParser(config),
					articlePath: mw.config.get('wgArticlePath'),
				},
				config,
			);
		} else if (this.lang === 'lua') {
			this.langConfig = {
				...config,
				titleParser(state, node): ReturnType<TitleParser> {
					const offsetAndContentmodel = getStringOffsetFull(state, node);
					if (!offsetAndContentmodel) {
						return undefined;
					}
					const [offset, contentmodel, func] = offsetAndContentmodel,
						from = node.from + offset,
						to = node.to - offset,
						title = mw.Title.newFromText(
							sliceDoc(state, {from, to}),
							contentmodel === 'sanitized-css' ? 10 : 0,
						),
						nsid = title?.getNamespaceId();
					return func === 'mw.loadData' && nsid !== 828 || func === 'require' && nsid !== 828 && nsid !== 850
						? undefined
						: {
							page: title?.getUrl(undefined),
							contentmodel,
							range: [from, to],
						};
				},
			};
		}
	}

	override initialize(config?: unknown, isMonaco?: boolean): void {
		if (this.#model) {
			throw new Error('A Monaco editor is already initialized!');
		} else if (isMonaco) {
			this.#init = this.#initMonaco();
			this.$textarea.data('jquery.textSelection', monacoTextSelection);
			return;
		}
		super.initialize(config);
		this.view!.dispatch({
			effects: StateEffect.appendConfig.of(
				keymap.of([
					{
						key: 'Mod-Shift-,',
						run(): boolean {
							void openPreference();
							return true;
						},
					},
				]),
			),
		});
		this.#setLangConfig(config as MwConfig);
		toggleButton(this.$toolbar, 'lineWrapping', true);
	}

	/** 将 Monaco 编辑器内容同步到 textarea */
	#sync(): void {
		this.#syncTimer = undefined;
		this.textarea.value = this.#model!.getValue();
	}

	/** 初始化 Monaco 编辑器 */
	async #initMonaco(): Promise<void> {
		const CDN = baseData.CDN || baseCDN;
		if (typeof monaco !== 'object' || !isGlobal('monaco')) {
			Object.assign(globalThis, {monaco: {CDN}});
		}
		if (typeof monaco.editor !== 'object') {
			Object.assign(globalThis, {
				monaco: (await import(
					`${CDN}/npm/monaco-wiki@${CodeMirror.monacoVersion || '3'}/dist/wiki.min.js`,
				) as {default: Promise<unknown>}).default,
			});
		}
		const {textarea, lang} = this,
			language = monacoLangs.get(lang) ?? lang,
			isWiki = language === 'wikitext',
			wrapping = isWiki || language === 'html' || language === 'plaintext',
			container = 'monaco-container';
		const Monaco = await monaco; // eslint-disable-line @typescript-eslint/await-thenable
		for (const editor of Monaco.editor.getEditors()) {
			if (editor.getContainerDomNode().classList.contains(container) && !editor.getDomNode()?.isConnected) {
				editor.getModel()?.dispose();
				editor.dispose();
			}
		}
		this.#model = Monaco.editor.createModel(textarea.value, language);
		this.#container = elt('div', {class: container});
		this.#refresh();
		textarea.before(this.#container);
		textarea.style.display = 'none';
		this.#editor = Monaco.editor.create(this.#container, {
			model: this.#model,
			automaticLayout: true,
			theme: this.#theme,
			readOnly: textarea.readOnly,
			wordWrap: wrapping ? 'on' : 'off',
			wordBreak: 'keepAll',
			glyphMargin: true,
			fontSize: parseFloat(getComputedStyle(textarea).fontSize),
			unicodeHighlight: {
				ambiguousCharacters: !isWiki && language !== 'html' && language !== 'plaintext',
			},
			multiCursorModifier: 'ctrlCmd',
			...this.#getMonacoOptions(),
		});
		// oxlint-disable-next-line no-bitwise
		this.#editor.addCommand(Monaco.KeyMod.CtrlCmd | Monaco.KeyMod.Shift | Monaco.KeyCode.Comma, () => {
			void openPreference();
		});
		if (language === 'json') {
			Monaco.json.jsonDefaults.setDiagnosticsOptions({
				allowComments: lang === 'jsonc',
				trailingCommas: lang === 'jsonc' ? 'ignore' : 'error',
			});
		}
		this.#model.onDidChangeContent(() => {
			clearTimeout(this.#syncTimer);
			this.#syncTimer = setTimeout(() => {
				this.#sync();
			}, 400);
		});
		this.#monacoHandler = (key): void => {
			if (this.#model?.linter && !this.#model.linter.disabled && linterMap.get(language) === key) {
				void this.#model.lint?.();
			}
		};
		monacoHook.add(this.#monacoHandler);
		toggleButton(this.$toolbar, 'lineWrapping', wrapping);
	}

	/** 刷新 Monaco 编辑器高度 */
	#refresh(): void {
		const {offsetHeight, style: {height}} = this.textarea;
		this.#container!.style.height = offsetHeight ? `${offsetHeight}px` : height;
	}

	override toggle(show = !this.#visible): void {
		const {textarea, $textarea} = this;
		if (!this.#model) {
			super.toggle(show);
			$textarea.data('jquery.textSelection', show && textSelection);
		} else if (show && !this.#visible) {
			this.#model.setValue(textarea.value);
			this.#refresh();
			this.#container!.style.display = '';
			textarea.style.display = 'none';
			$textarea.data('jquery.textSelection', monacoTextSelection);
		} else if (!show && this.#visible) {
			if (this.#syncTimer !== undefined) {
				clearTimeout(this.#syncTimer);
				this.#sync();
			}
			this.#container!.style.display = 'none';
			textarea.style.display = '';
			$textarea.removeData('jquery.textSelection');
		}
		this.#visible = show;
		setButtonActive(this.$toolbar, show);
	}

	override destroy(): void {
		if (this.visible) {
			this.toggle(false);
		}
		if (this.#editor) {
			clearTimeout(this.#syncTimer);
			this.#editor.dispose();
			this.#model!.dispose();
			this.#container!.remove();
			this.#editor = undefined;
			this.#model = undefined;
			this.#container = undefined;
		}
		this.$textarea.data('CodeMirror6', null);
		this.$toolbar?.removeClass(['readonly', 'wiki', 'coding'].map(s => `codemirror-${s}`).join(' '))
			.find(getGroup(['', 'format', 'more', 'search']))
			.remove();
		mwHook.remove(this.#handler!);
		this.#handler = undefined;
		if (this.#monacoHandler) {
			monacoHook.remove(this.#monacoHandler);
			this.#monacoHandler = undefined;
		}
		this.#removeThemeListener();
		this.#observer = undefined;
		this.#listener = undefined;
		instances.delete(this.textarea);
		super.destroy();
	}

	override async setLanguage(lang?: string, config?: unknown): Promise<void> {
		if (this.#model) {
			throw new Error('Cannot change the language of a Monaco editor!');
		}
		const isWiki = lang === 'mediawiki' || lang === 'html';
		if (isWiki) {
			config ??= this.langConfig;
			Object.assign(config as MwConfig, await prepareSuggest(this.page));
		}
		void super.setLanguage(lang, config);
		this.#setLangConfig(config as MwConfig);
		this.$toolbar?.toggleClass('codemirror-coding', !isWiki);
	}

	override setContent(content: string, force?: boolean): void {
		if (this.#model) {
			this.#model.setValue(content);
		} else {
			super.setContent(content, force);
		}
	}

	/** 获取编辑器内容 */
	getContent(): string {
		return this.view?.state.doc.toString() ?? this.#model?.getValue() ?? this.textarea.value;
	}

	#getMonacoOptions(): editor.IEditorOptions & editor.IGlobalEditorOptions {
		const {indent, columnGuide, lang} = this,
			tab = indent.includes('\t');
		return {
			tabSize: tab ? 4 : indent.length,
			insertSpaces: !tab,
			rulers: lang !== 'mediawiki' && columnGuide > 0 ? [columnGuide] : [],
		};
	}

	override setIndent(indent: string | number): void {
		super.setIndent(indent);
		if (this.#editor) {
			this.#editor.updateOptions(this.#getMonacoOptions());
		}
	}

	override setColumnGuide(col: number): void {
		super.setColumnGuide(col);
		if (this.#editor) {
			this.#editor.updateOptions(this.#getMonacoOptions());
		}
	}

	override setLineWrapping(wrapping: boolean): void {
		if (this.#editor) {
			this.#editor.updateOptions({wordWrap: wrapping ? 'on' : 'off'});
		} else {
			super.setLineWrapping(wrapping);
		}
		toggleButton(this.$toolbar, 'lineWrapping', wrapping);
	}

	// @ts-expect-error override return type
	override async getLinter(opt?: Option | LiveOption): Promise<LintSources | undefined> {
		const {view, lang, dialect, page, ns} = this;
		if (view) {
			const linter = await super.getLinter(opt);
			if (isWMF) {
				switch (lang) {
					case 'mediawiki':
						return getLintSources(lang, linter, [
							await getParsoidLintSource(page, opt),
							await getTemplateDataLintSource(this, opt),
						]);
					case 'lua':
						return getLintSources(lang, linter, [await getScribuntoLintSource(page)]);
					case 'css':
						if (dialect === 'sanitized-css') {
							return getLintSources(lang, linter, [await getTemplateStylesLintSource(page)]);
						}
						break;
					case 'javascript':
						if (isRLModule(page, ns)) {
							return getLintSources(lang, linter, [await getPeastLintSource(page)]);
						}
					// no default
				}
			}
			cmLinters.set(lang, linter);
			return linter;
		} else if (this.#model?.linter) {
			this.#model.linter.option = opt;
		}
		return undefined;
	}

	/**
	 * 获取基础 linter 选项
	 * @param lang 语言
	 * @param i18n I18n 语言列表
	 */
	#getBasicOpt(lang: string, i18n?: string[]): any { // oxlint-disable-line @typescript-eslint/no-explicit-any
		switch (lang) {
			case 'javascript':
				return {...jsConfig, ...codeConfigs.get('ESLint')};
			case 'css':
				return codeConfigs.get('Stylelint');
			case 'mediawiki':
				return i18n
					? {getConfig: this.getWikiConfig, i18n}
					: {defaultSeverity: RuleState.error, ...wikilint, css: this.#getBasicOpt('css')};
			default:
				return undefined;
		}
	}

	/**
	 * 添加或移除默认 linter
	 * @param on 是否添加
	 */
	async defaultLint(on: boolean): Promise<void> {
		if (!on) {
			if (this.view) {
				this.lint();
			} else {
				void this.#model?.lint?.(false);
			}
			return;
		}
		const {lang, ns, dialect, page} = this,
			loaded = cmLinters.has(lang);
		if (!loaded) {
			let defaultOpt: Option;
			if (typeof ns === 'number') {
				if (lang === 'mediawiki' && ns !== 10 && ns !== 828 && ns !== 2 && notDoc(page)) {
					defaultOpt = {include: false};
				} else if (lang === 'javascript') {
					defaultOpt = (
						isRLModule(page, ns) ? {parserOptions: {ecmaVersion: 10}} : {}
					) satisfies Linter.LegacyConfig;
				}
			}
			let opt: LiveOption | undefined;
			switch (lang) {
				case 'mediawiki': {
					const option = {...defaultOpt, ...this.#getBasicOpt(lang, await languageFallbacks)};
					opt = (runtime): Option => runtime ? this.#getBasicOpt(lang) : option;
					break;
				}
				case 'javascript':
					opt = (): Option => ({...defaultOpt, ...this.#getBasicOpt(lang)});
					break;
				case 'css':
					opt = (): Option => {
						const option: Config | undefined = this.#getBasicOpt(lang);
						if (dialect === 'sanitized-css') {
							const rules = option?.rules;
							return {
								...option,
								rules: {
									...rules,
									'property-no-vendor-prefix': [
										true,
										{
											ignoreProperties: ['user-select'],
										},
									],
									'property-disallowed-list': [
										...(rules?.['property-disallowed-list'] as string[] | undefined) ?? [],
										'/^--/',
									],
								},
							};
						}
						return option;
					};
					break;
				case 'vue':
					opt = (): Option => ({
						js: {
							...this.#getBasicOpt('javascript'),
							parserOptions: {ecmaVersion: 10, sourceType: 'script'},
						},
						css: this.#getBasicOpt('css'),
					});
					break;
				case 'html': {
					const option = this.#getBasicOpt('mediawiki', await languageFallbacks);
					opt = (runtime): Option => runtime
						? {
							wiki: this.#getBasicOpt('mediawiki'),
							js: this.#getBasicOpt('javascript'),
							css: this.#getBasicOpt('css'),
						}
						: option;
					break;
				}
				case 'lua':
					opt = (): Option => {
						const option = codeConfigs.get('Luacheck');
						return option && typeof option === 'object' ? {std: 'mediawiki', ...option} : option;
					};
				// no default
			}
			await this.getLinter(opt);
		}
		if (this.view) {
			this.lint(cmLinters.get(lang));
		} else {
			/** @todo 动态更新 `this.#model.linter.lint` */
			void this.#model?.lint?.();
		}
	}

	// @ts-expect-error convert a function property to a method
	override async getWikiConfig(this: void): Promise<ConfigData> {
		const [mwConfig, minConfig] = await Promise.all([getMwConfig(tagModes), wikiparse.getConfig()]);
		return getParserConfig(minConfig, mwConfig);
	}

	override prefer(extensions: string[] | Record<string, boolean>): void {
		if (!isEditor(this.textarea) && Array.isArray(extensions)) {
			extensions = extensions.filter(ext => ext !== 'scrollPastEnd');
		}
		const hasExtension = Array.isArray(extensions)
			? (ext: string): boolean => extensions.includes(ext)
			: (ext: string): boolean | undefined => extensions[ext];
		const hasLint = hasExtension('lint'),
			hasSpecialChars = hasExtension('highlightSpecialChars') && hasExtension('highlightWhitespace'),
			autocompletion = hasExtension('autocompletion'),
			isWiki = this.lang === 'mediawiki';
		if (hasLint !== undefined) {
			void this.defaultLint(hasLint);
		}
		if (hasSpecialChars !== undefined) {
			toggleButton(this.$toolbar, 'invisibleChars', hasSpecialChars);
		}
		if (autocompletion !== undefined) {
			toggleButton(this.$toolbar, 'autocomplete', autocompletion);
		}
		if (this.view) {
			super.prefer(extensions);
			return;
		} else if (!this.#editor || !this.#model) {
			throw new Error('The editor is not initialized!');
		}
		if (isWiki) {
			escape(this.#editor, hasExtension('escape'));
		}
		const options: Record<string, unknown> = {};
		for (const [key, opts, off, on] of cmAvail) {
			const has = hasExtension(key);
			if (has !== undefined) {
				if (typeof opts === 'string') {
					options[opts] = has ? on : off;
				} else {
					for (const opt of opts) {
						options[opt] = has ? on : off;
					}
				}
			}
		}
		this.#editor.updateOptions(options);
	}

	#removeThemeListener(): void {
		this.#observer?.disconnect();
		mediaQuery.removeEventListener('change', this.#listener!);
	}

	override setTheme(theme: string, auto?: boolean): void {
		if (theme === 'auto') {
			this.#observer ??= getObserver(this);
			this.#observer.observe(documentElement, {attributes: true, attributeFilter: ['class']});
			mediaQuery.addEventListener('change', this.#listener!);
			setTheme(this);
			return;
		} else if (!auto) {
			this.#removeThemeListener();
		}
		this.#theme = monacoThemes.get(theme) ?? theme;
		if (this.#editor) {
			this.#editor.updateOptions({theme: this.#theme});
			return;
		}
		super.setTheme(theme);
	}

	override replaceSelections(func: ReplaceFunction): void {
		if (this.#editor) {
			const edits = this.#editor.getSelections()!.map((range): editor.ISingleEditOperation => {
				const result = func(this.#model!.getValueInRange(range), {
					from: this.#model!.getOffsetAt(range.getStartPosition()),
					to: this.#model!.getOffsetAt(range.getEndPosition()),
				});
				return {range, text: typeof result === 'string' ? result : result[0]};
			});
			this.#editor.executeEdits('replaceSelection', edits);
			return;
		}
		super.replaceSelections(func);
	}

	/**
	 * 将 textarea 替换为 CodeMirror
	 * @param textarea textarea 元素
	 * @param lang 语言
	 * @param opt 选项
	 * @param opt.ns 命名空间
	 * @param opt.page 页面标题
	 * @param opt.extensions 扩展名列表
	 */
	static async fromTextArea(
		textarea: HTMLTextAreaElement,
		lang?: string | null,
		{ns, page, extensions = []}: CodeMirrorOptions = {},
	): Promise<CodeMirror> {
		if (instances.has(textarea)) {
			throwInitError();
		}
		instances.set(textarea, undefined);
		if (ns === undefined) {
			if (!lang) {
				const {wgAction, wgNamespaceNumber, wgPageContentModel, wgCanonicalSpecialPageName} = mw.config.get();
				if (wgAction === 'edit' || wgAction === 'submit') {
					ns = wgNamespaceNumber;
					lang = wgPageContentModel;
				} else if (wgCanonicalSpecialPageName === 'Upload') {
					ns = 6;
					lang = 'mediawiki';
				} else if (
					wgCanonicalSpecialPageName === 'ExpandTemplates'
					&& (textarea.name === 'wpInput' || textarea.id === 'output')
				) {
					ns = 0;
					lang = 'mediawiki';
				} else {
					await mw.loader.using('oojs-ui-windows');
					lang = await OO.ui.prompt(msg('contentmodel'));
				}
			} else if (page) {
				await mw.loader.using('mediawiki.Title');
				ns = mw.Title.newFromText(page)?.getNamespaceId();
			}
		}
		let language = lang?.toLowerCase() || 'plain';
		const dialect: Dialect = language === 'sanitized-css' ? language : undefined;
		if (/\bjsonconfig\b/u.test(language)) {
			language = 'jsonc';
		} else if (language === 'wikitext' && ns === 274 && notDoc(page)) {
			language = 'html';
		} else if (langMap.has(language)) {
			language = langMap.get(language)!;
		}
		const $textarea = $(textarea),
			allPrefs = [...prefs, ...extensions],
			isWiki = language === 'mediawiki' || language === 'html';
		let resize = true;
		if (
			$textarea.data('wikiEditorContext')
			|| allPrefs.includes('wikiEditor') && isEditor(textarea)
		) {
			try {
				await wikiEditor($textarea, textarea.readOnly, isWiki);
				resize = false;
			} catch (e) {
				if (e instanceof Error && e.message === 'no-wikiEditor') {
					void mw.notify(msg(e.message), {type: 'error'});
				}
				prefs.delete('wikiEditor');
			}
		}
		await loadJSON;
		/** @todo 已停止支持Vue，一段时间后移除额外逻辑 */
		const isCM = language === 'vue' || !useMonaco.has(monacoPrefLangs.get(language) ?? language),
			defer = isCM && (isWiki || language === 'lua'),
			cm = new CodeMirror(
				textarea,
				defer ? undefined : language,
				dialect,
				isCM,
				ns,
				page,
				localStorage.getItem(themeKey) || 'auto',
			);
		cm.dialect = dialect;
		$textarea.data('CodeMirror6', cm);
		if (defer) {
			await cm.setLanguage(
				language,
				isWiki ? await getMwConfig(tagModes) : await prepareSuggest(cm.page, true),
			);
		}
		await cm.#init;
		cm.prefer(allPrefs);
		const indent = localStorage.getItem(indentKey),
			col = Number(localStorage.getItem(colKey));
		if (indent) {
			cm.setIndent(indent);
		}
		if (col > 0) {
			cm.setColumnGuide(col);
		}
		if (resize) {
			cm.view?.dispatch({
				effects: StateEffect.appendConfig.of(
					tooltips({
						tooltipSpace(view) {
							const {top, bottom} = view.dom.getBoundingClientRect();
							return {
								left: 0,
								right: documentElement.clientWidth,
								top: Math.max(0, top),
								bottom: Math.min(documentElement.clientHeight, bottom),
							};
						},
					}),
				),
			});
		}
		return cm;
	}
}

Object.assign(CodeMirror, {templateData});
