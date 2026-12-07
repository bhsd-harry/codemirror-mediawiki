import {configureNesting} from '@lezer/html';
import {htmlLanguage, htmlCompletionSourceWith} from '@codemirror/lang-html';
import {javascript, javascriptLanguage} from '@codemirror/lang-javascript';
import {cssLanguage} from '@codemirror/lang-css';
import {LanguageSupport} from '@codemirror/language';
import {cssCompletion, markLinkPlugin} from './css.js';
import {jsCompletion, markGlobalsAndDocTagPlugin} from './javascript.js';
import {mediawikiBase} from './mediawiki.js';
import {lightHighlightStyle} from './theme.js';
import {markLinkBasic, getMarkPlugin} from './util.js';
import type {Extension} from '@codemirror/state';
import type {MwConfig} from './token.js';
import type {CodeMirror6} from './codemirror.js';

export const getCommonSupport = (cm?: CodeMirror6): Extension => [
	javascript().support,
	jsCompletion,
	cssCompletion(),
	markGlobalsAndDocTagPlugin(cm),
	markLinkPlugin(cm),
	getMarkPlugin(markLinkBasic((state, {to}) => !htmlLanguage.isActiveAt(state, to, -1)), cm),
];

export default (config: MwConfig, cm?: CodeMirror6): LanguageSupport => {
	const {language, support} = mediawikiBase(config),
		/** @test */
		lang = htmlLanguage.configure({
			wrap: configureNesting(
				[
					{tag: 'script', parser: javascriptLanguage.parser},
					{tag: 'style', parser: cssLanguage.parser},
					{tag: 'noinclude', parser: language.parser},
				],
				[{name: 'style', parser: cssLanguage.parser.configure({top: 'Styles'})}],
			),
		}),
		/** @test */
		autocomplete = htmlLanguage.data.of({
			autocomplete: htmlCompletionSourceWith({
				extraTags: {
					noinclude: {globalAttrs: false},
				},
			}),
		}),
		langSupport = new LanguageSupport(
			lang,
			[
				autocomplete,
				support,
				lightHighlightStyle,
				getCommonSupport(cm),
			],
		);
	Object.assign(langSupport, {nestedMWLanguage: language});
	return langSupport;
};
