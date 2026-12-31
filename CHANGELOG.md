<!-- markdownlint-disable first-line-h1 line-length -->
## 4.9.2

*2027-01-01*

**Fixed**

- Failed to load [eslint-plugin-vue](https://eslint.vuejs.org/) in the Vue mode

## 4.9.1

*2026-12-27*

**Fixed**

- No templates or arguments should be allowed in gallery images in the MediaWiki mode
- The [`fromTextArea`](./mw/README.md#fromtextarea) static method now applies the theme during first painting of the editor on a MediaWiki site

## 4.9.0

*2026-12-13*

**Added**

- The [lint](./README.md#lint) extension for JSON and JSONC modes now provides quick-fix suggestions from [jsonc-linter](https://www.npmjs.com/package/jsonc-linter)
- The [`fromTextArea`](./mw/README.md#fromtextarea) static method can now infer the unspecified namespace from the page name on a MediaWiki site

## 4.8.3

*2026-12-09*

**Added**

- [Autocompletion](./README.md#autocompletion) suggestions for [`mw.date`](https://www.mediawiki.org/wiki/Extension:Scribunto/Lua_reference_manual#Date_library) in the Lua mode

**Fixed**

- Compatibility with `"moduleResolution": "nodenext"` in TypeScript

## 4.8.2

*2026-11-29*

**Fixed**

- The [openLinks](./README.md#openlinks) extension for external links containing HTML entities in the MediaWiki mode
- The [scrollHandler](https://codemirror.net/docs/ref/#view.EditorView^scrollHandler) is no longer overridden
- API query for template data on a MediaWiki site where [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) is installed
- [Autocompletion](./README.md#autocompletion) suggestions for page names in the MediaWiki mode on a MediaWiki site when the user types fast and the API query is slow to respond
- Potential issues when there are multiple CodeMirror editors on the same page
- Keyboard shortcut `Ctrl` + `Shift` + `[`/`Cmd` + `Alt` + `[` now folds all sections and tables at multiple cursors in the MediaWiki mode
- The [indentGuide](./README.md#indentguide) extension for blank lines
- ESLint configurations that disable specific global variables using `off` in the JavaScript mode
- The [openLinks](./README.md#openlinks) extension should only show underlines when `Ctrl`/`Cmd` is pressed

## 4.8.1

*2026-11-08*

**Fixed**

- Console warning due to missing source map

**Changed**

- Underlines for links are now only shown when the [openLinks](./README.md#openlinks) extension is enabled
- File links in the MediaWiki mode are now assigned different CSS classes instead of the same CSS classes as regular links

## 4.8.0

*2026-10-26*

**Added**

- `Alt` + `Backspace`/`Alt` + `Delete` now deletes from the cursor to the start/end of the line on Windows

**Fixed**

- External links containing HTML comments in the MediaWiki mode
- The [autocompletion](./README.md#autocompletion) extension may fail to suggest page names when language conversion is involved on a MediaWiki site

**Changed**

- `Ctrl` + `d`/`Cmd` + `d` now deletes the current lines instead of [selecting the next occurrence](https://codemirror.net/docs/ref/#search.selectNextOccurrence) of the selected text

## 4.7.2

*2026-10-18*

**Added**

- The [autocompletion](./README.md#autocompletion) and [openLinks](./README.md#openlinks) extensions now support more parser functions in the MediaWiki mode

**Fixed**

- The [openLinks](./README.md#openlinks) extension for parser function arguments in the MediaWiki mode on a MediaWiki site
- Highlighting of language conversion syntax in a template argument in the MediaWiki mode
- RangeError from the [signatureHelp](./README.md#signaturehelp) extension when deleting characters at the end of the document in the MediaWiki mode

## 4.7.1

*2026-10-07*

**Added**

- When used on a MediaWiki site, the extension options in the preference dialog now link to the corresponding sections in the README file on GitHub

**Fixed**

- Failure to recognize the `Scribunto` content model in [`fromTextArea`](./mw/README.md#fromtextarea) on a MediaWiki site
- The [stickyScroll](./README.md#stickyscroll) extension is now compatible with [`setTheme`](./README.md#settheme)

## 4.6.1

*2026-10-02*

**Fixed**

- Cursor misalignment when both the [allowMultipleSelections](./README.md#allowmultipleselections) and the [blockCursor](./README.md#blockcursor) extensions are disabled in Firefox
- The [undo history](https://codemirror.net/docs/ref/#h_undo_history) when no changes have been made to the content

## 4.6.0

*2026-09-20*

**Added**

- Method [`getNodeAt`](./README.md#getnodeat) now takes an optional second argument to specify the side to [resolve](https://lezer.codemirror.net/docs/ref/#common.Tree.resolve) the node
- The [autocompletion](./README.md#autocompletion) extension now also suggests root CSS variables in the CSS mode on a MediaWiki site
- The [openLinks](./README.md#openlinks) extension now also supports Lua functions `mw.ext.TemplateStyles.link` on a MediaWiki site
- The [autocompletion](./README.md#autocompletion) extension now also suggests [loadable libraries](https://www.mediawiki.org/wiki/Extension:Scribunto/Lua_reference_manual#Loadable_libraries) in the Lua mode on a MediaWiki site
- The [openLinks](./README.md#openlinks) and [autocompletion](./README.md#autocompletion) extensions now also support localized aliases for the `Module` namespace in the Lua mode on a MediaWiki site
- The [openLinks](./README.md#openlinks) extension now also supports external links and wiki links in comments

**Fixed**

- When the [openLinks](./README.md#openlinks) extension is enabled in the MediaWiki mode, hover styles for links are now also applied to the link fragments
- Potential TypeError from [`setColumnGuide`](./README.md#setcolumnguide)

**Changed**

- Links are no longer underlined unless hovered

## 4.5.1

*2026-09-04*

**Fixed**

- [WikiEditor](./mw/README.md#wikieditor) toolbar icon for sorting selected lines in an ascending order on a MediaWiki site
- Switching off the [linter](./README.md#lint) should also destroy the auto-fix menu in the status bar
- Draw the [dropCursor](https://codemirror.net/docs/ref/#view.dropCursor) when [allowMultipleSelections](./README.md#allowmultipleselections) or [blockCursor](./README.md#blockcursor) extensions are enabled

## 4.5.0

*2026-08-28*

**Added**

- New extension option: [stickyScroll](./README.md#stickyscroll)

**Fixed**

- The Lua linter now ignores [unused argument](https://luacheck.readthedocs.io/en/stable/warnings.html#list-of-warnings) `...` in vararg functions

## 4.4.1

*2026-08-21*

**Fixed**

- [foldAll](https://codemirror.net/docs/ref/#language.foldAll) command in the MediaWiki mode when there are both inline and block foldable ranges

## 4.4.0

*2026-08-17*

**Changed**

- The [colorPicker](./README.md#colorpicker) extension now parses CSS colors natively using [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) instead of [culori](https://culorijs.org/)

## 4.3.0

*2026-08-11*

**Added**

- New [WikiEditor](./mw/README.md#wikieditor) toolbar buttons to sort selected lines on a MediaWiki site

## 4.2.3

*2026-07-29*

**Changed**

- When editing ResourceLoader modules (including [site JS](https://www.mediawiki.org/wiki/ResourceLoader/Core_modules#site), [user JS](https://www.mediawiki.org/wiki/ResourceLoader/Core_modules#user) and gadgets) on a MediaWiki site, the default [ESLint](./mw/README.md#eslint) configuration now supports [ES2019](https://phabricator.wikimedia.org/T419142)

## 4.2.2

*2026-07-20*

**Changed**

- The [tag matching](./README.md#bracketmatching) behavior in the MediaWiki mode now follows the [@codemirror/lang-html](https://www.npmjs.com/package/@codemirror/lang-html) package
- [Autocompletion](./README.md#autocompletion) for behavior switches in the MediaWiki mode now always suggest the uppercase form

## 4.2.1

*2026-07-16*

**Fixed**

- Filter out Parsoid diagnostics with invalid ranges in the MediaWiki mode on a MediaWiki site

## 4.2.0

*2026-07-12*

**Added**

- The [signatureHelp](./README.md#signaturehelp) extension now also supports AbuseFilter built-in functions

## 4.1.0

*2026-07-02*

**Added**

- Highlight `<pre format="wikitext">` tags in the MediaWiki mode

## 4.0.0

*2026-06-20*

**Changed**

- Tooltips are now displayed above the associated text
- When used on a MediaWiki site, direct usage of the `CodeMirror` constructor is now discouraged in favor of the static method [`fromTextArea`](./mw/README.md#fromtextarea)
- When used on a MediaWiki site, the static method [`fromTextArea`](./mw/README.md#fromtextarea) now require an object argument to specify extra options instead of multiple parameters

## 3.21.0

*2026-06-11*

**Added**

- The [colorPicker](./README.md#colorpicker) extension now also supports named CSS colors in `style` attributes in the MediaWiki mode

## 3.20.0

*2026-06-09*

**Fixed**

- Support BCP 47 language tags in language conversion syntax in the MediaWiki mode

## 3.19.1

*2026-06-02*

**Fixed**

- Font size of extension tags in section headers in the MediaWiki mode

**Changed**

- [CodeMirror 6](https://codemirror.net/) packages are now peer dependencies

## 3.18.1

*2026-05-20*

**Fixed**

- Issues with user-specified versions of [Monaco-Wiki](https://www.npmjs.com/package/monaco-wiki) when using the Monaco editor on a MediaWiki site
- Incompatibility between the [indentGuide](./README.md#indentguide) extension and the [codeFolding](./README.md#codefolding) extension

## 3.18.0

*2026-05-19*

**Added**

- ESLint for the Vue mode now supports the [eslint-plugin-vue](https://eslint.vuejs.org/) plugin
- WikiLint now reports unknown macros in `<math>` and `<score>` extension tags in the MediaWiki mode

**Removed**

- Monaco editor support for the Vue mode on a MediaWiki site

## 3.17.1

*2026-05-11*

**Fixed**

- Missing tooltip styles for the [signatureHelp](./README.md#signaturehelp) extension in the MediaWiki mode, since [v3.17.0](#3170)
- Stylelint for unquoted style attribute values in the mixed MediaWiki-HTML and Vue modes

**Changed**

- Adding an `exports` field to `package.json`

## 3.17.0

*2026-05-10*

**Added**

- Language support for JSONC

**Fixed**

- When using the Monaco editor on a MediaWiki site, the default theme should follow the system color scheme if the user has not explicitly set a theme preference
- When using the Monaco editor on a MediaWiki site, the diagnostic hover tooltip was not shown if the [hover](./README.md#hover) extension was disabled

## 3.16.0

*2026-05-05*

**Added**

- New extension options: [blockCursor](./README.md#blockcursor) and [indentGuide](./README.md#indentguide)

**Fixed**

- Font size of level 1 and 2 section headers in the MediaWiki mode
- Fix-all actions for ESLint diagnostics in the JavaScript, mixed MediaWiki-HTML and Vue modes
- Styles for the [openLinks](./README.md#openlinks) extension when the [highlightWhitespace](./README.md#highlightwhitespace) extension is also enabled

**Removed**

- The option `nord` is removed from the preference dialog on a MediaWiki site, since it is an alias of the `dark` theme

## 3.15.0

*2026-04-30*

**Added**

- The Lua linter can now be dynamically [configured](https://luacheck.readthedocs.io/en/stable/config.html#config-options) in the [preference dialog](./mw/README.md#luacheck) on a MediaWiki site
- When using the Monaco editor on a MediaWiki site, the linter will be immediately re-executed when it is reconfigured in the [preference dialog](./mw/README.md#preference-dialog)
- New method: [`setColumnGuide`](./README.md#setcolumnguide)

**Fixed**

- The [openLinks](./README.md#openlinks) extension and the [autocompletion](./README.md#autocompletion) extension now respect [`$wgTemplateStylesDefaultNamespace`](https://www.mediawiki.org/wiki/Extension:TemplateStyles#Configuration) when available on a MediaWiki site
- An auto-indentation issue when pressing `Enter` at the beginning of a line in the MediaWiki mode

**Changed**

- The [@bhsd/codemirror-css-color-picker](https://www.npmjs.com/package/@bhsd/codemirror-css-color-picker) package has been upgraded to v7, which may contain breaking changes for the [colorPicker](./README.md#colorpicker) extension
- The argument of the [`setIndent`](./README.md#setindent) method can now be either a string (e.g., `'    '` or `'\t'`) or a number representing the number of spaces (e.g., `4`)

## 3.14.0

*2026-04-23*

**Added**

- The [openLinks](./README.md#openlinks) extension and the [autocompletion](./README.md#autocompletion) extension now supports internal links starting with `../` in the MediaWiki mode on a MediaWiki site
- The [openLinks](./README.md#openlinks) extension now also supports internal links containing HTML comments in the MediaWiki mode on a MediaWiki site
- New methods: [`customHighlight`](./README.md#customhighlight) and [`clearCustomHighlight`](./README.md#clearcustomhighlight)
- The [hover](./README.md#hover) extension now also supports AbuseFilter built-in keywords, variables and functions

**Fixed**

- Missing styles for some tokens in the MediaWiki mode, since [v3.13.0](#3130)

**Changed**

- When not selecting any text, pressing `Tab` now inserts a tab character instead of increasing the indentation of the current line

## 3.13.0

*2026-04-17*

**Added**

- The [openLinks](./README.md#openlinks) extension now also supports Lua functions `require`, `mw.loadData` and `mw.loadJsonData` on a MediaWiki site
- [Autocompletion](./README.md#autocompletion) for the `src` attribute of `<templatestyles>` tags in the MediaWiki mode and Lua functions `require`, `mw.loadData` and `mw.loadJsonData` in the Lua mode on a MediaWiki site

## 3.12.5

*2026-04-10*

**Added**

- Link or template suggestions in the [autocompletion](./README.md#autocompletion) extension now include resolved redirects on a MediaWiki site

**Fixed**

- Font size of the [gotoLine](https://codemirror.net/docs/ref/#search.gotoLine) panel, which is a regression caused by [@codemirror/search 6.6.0](https://codemirror.net/docs/changelog/#%40codemirror%2Fsearch-6.6.0-(2026-01-13))
- Error message in the status bar should not be clickable

## 3.12.4

*2026-04-08*

**Fixed**

- The editor remains vertically resizable when [WikiEditor](https://www.mediawiki.org/wiki/Extension:WikiEditor) does not provide a bottom resizing bar on a MediaWiki site

## 3.12.3

*2026-03-30*

**Added**

- TeX math syntax highlighting and [autocompletion](./README.md#autocompletion) for content inside `<math>`, `<chem>` and `<ce>` tags in the MediaWiki mode
- [LilyPond](https://lilypond.org/) syntax highlighting and [autocompletion](./README.md#autocompletion) for content inside `<score>` tags in the MediaWiki mode
- Commenting with `Mod` + `/` now also works for JSONC content inside `<mapframe>` and `<maplink>` tags and LilyPond content inside `<score>` tags in the MediaWiki mode

## 3.12.2

*2026-03-26*

**Added**

- Highlight JSDoc name annotations if followed by a hyphen in the JavaScript mode
- JSON/JSONC content inside `<templatedata>`, `<mapframe>` and `<maplink>` tags in the MediaWiki mode is now syntax highlighted
- The [bracketMatching](./README.md#bracketmatching) extension now supports selecting the whole document with quadruple-click

**Fixed**

- LDoc type annotations in the Lua mode

## 3.12.1

*2026-03-24*

**Added**

- The [bracketMatching](./README.md#bracketmatching) extension now supports selecting the line block containing matching brackets with triple-click
- [JSDoc](https://jsdoc.app/) and [LDoc](https://lunarmodules.github.io/ldoc/) annotations are now syntax highlighted

**Fixed**

- Issues with the [bidiIsolates](./README.md#bidiisolates) extension in the MediaWiki mode
- Issues with tag matching in the [bracketMatching](./README.md#bracketmatching) extension in the MediaWiki mode

## 3.12.0

*2026-03-17*

**Added**

- The editor is now vertically resizable when the [wikiEditor](./mw/README.md#wikieditor) extension is disabled on a MediaWiki site
- Wikitext linting with [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) on a MediaWiki site can now be enabled or disabled in the [preference dialog](./mw/README.md#preference-dialog)
- New extension option: [closeTags](./README.md#closetags)

**Fixed**

- Section header styles in certain conditions in the MediaWiki mode
- The [bracketMatching](./README.md#bracketmatching) extension for enclosing brackets
- The [bracketMatching](./README.md#bracketmatching) extension now ignores brackets in regular expressions in the JavaScript mode and the Vue mode

## 3.11.5

*2026-03-12*

**Fixed**

- When using the [lint](./README.md#lint) extension, pressing `F8` no longer skips overlapping diagnostics
- When using the [lint](./README.md#lint) extension, the status bar now displays the message of the nearest diagnostic overlapping the selected text

## 3.11.4

*2026-03-07*

**Fixed**

- Missing recommended ESLint rules for the JavaScript mode in the [lint](./README.md#lint) extension

## 3.11.3

*2026-03-01*

**Fixed**

- The position indicator in the status bar is now correctly initialized

## 3.11.2

*2026-02-23*

**Fixed**

- [Vue-specific Stylelint rule configurations](https://github.com/ota-meshi/stylelint-config-recommended-vue/blob/main/lib/vue-specific-rules.js) and JavaScript globals for the Vue mode

## 3.11.1

*2026-02-08*

**Changed**

- Monospaced font is now enforced for non-MediaWiki modes on a MediaWiki site

## 3.11.0

*2026-02-05*

**Added**

- When using the [lint](./README.md#lint) extension for the JavaScript/Vue/mixed MediaWiki-HTML modes, global JavaScript variables will be highlighted based on the [ESLint legacy configuration](https://eslint.org/docs/latest/use/configure/language-options-deprecated#specifying-environments)
- The [signatureHelp](./README.md#signaturehelp) extension now supports dismissing the tooltip with the `Escape` key
- The [signatureHelp](./README.md#signaturehelp) extension now supports template calls when [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) is installed on a MediaWiki site

**Changed**

- The default CDN for loading the [WikiParser-Node](https://www.npmjs.com/package/wikiparser-node) library is now https://fastly.jsdelivr.net

## 3.10.2

*2026-02-01*

**Changed**

- Layout of the template [hover](./README.md#hover) tooltip when [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) is installed on a MediaWiki site
- The [lint](./README.md#lint) extension no longer includes [lintKeymap](https://codemirror.net/docs/ref/#lint.lintKeymap)

## 3.10.1

*2026-01-28*

**Fixed**

- Missing styles for the Lua mode
- Quick-fix positions for nested Wikitext in the mixed MediaWiki-HTML mode

## 3.10.0

*2026-01-25*

**Added**

- [CodeFolding](./README.md#codefolding) keyboard shortcuts now work with sections and tables in the MediaWiki mode
- New optional argument for [`registerMediaWiki`](./README.md#mediawiki) to specify the article path of a MediaWiki site
- Language support for [Extension:AbuseFilter](https://www.mediawiki.org/wiki/Extension:AbuseFilter)
- Wikitext linting with [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) on a WMF-hosted site
- The [hover](./README.md#hover) extension now also supports template parameter names if [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) is installed on a MediaWiki site
- Highlight built-in global variables in the JavaScript mode and the Lua mode

**Fixed**

- Do not highlight language conversion-like syntax (i.e., `-{}-`) on a MediaWiki site where language conversion is disabled
- Non-width image keywords starting with `$1` (e.g., `$1页` in Chinese)
- [Autocompletion](./README.md#autocompletion) for the mixed MediaWiki-HTML mode
- Missing styles for the [signatureHelp](./README.md#signaturehelp) tooltip in the MediaWiki mode
- Highlighting of parser functions and parser function argument names in the MediaWiki mode
- [CodeFolding](./README.md#codefolding) for moderately long sections and tables in the MediaWiki mode

**Changed**

- The [bidiIsolates](./README.md#bidiisolates) extension is no longer bundled with the MediaWiki mode by default

## 3.9.2

*2026-01-14*

**Fixed**

- Use [`mw.Message#parse`](https://doc.wikimedia.org/mediawiki-core/master/js/mw.Message.html#parse) to sanitize HTML strings generated by [Extension:TemplateStyles](https://www.mediawiki.org/wiki/Extension:TemplateStyles) on a WMF-hosted site

## 3.9.1

*2026-01-13*

**Fixed**

- Press `Enter` to accept the selected suggestion in the [autocompletion](./README.md#autocompletion) extension

## 3.9.0

*2026-01-09*

**Added**

- JavaScript linting with [Peast](https://github.com/mck89/peast) on a WMF-hosted site
- CSS linting with [Extension:TemplateStyles](https://www.mediawiki.org/wiki/Extension:TemplateStyles) on a WMF-hosted site
- Lua linting with [Extension:Scribunto](https://www.mediawiki.org/wiki/Extension:Scribunto) on a WMF-hosted site
- JSON linter now also reports duplicate object keys
- New method: [`replaceSelections`](./README.md#replaceselections)

**Fixed**

- Duplicate [highlighting styles](https://codemirror.net/docs/ref/#language.HighlightStyle) in the dark theme
- Italic free external link protocols in the MediaWiki mode
- The [`replaceSelection`](https://doc.wikimedia.org/mediawiki-core/master/js/module-jquery.textSelection.html#.replaceSelection) command of `jquery.textSelection` should work for multiple cursors when using the Monaco editor on a MediaWiki site

**Changed**

- ESLint no longer reports undefined rules
- Pressing `Enter` now inserts a new line with identical indentation (spaces or tabs) as the current line in the MediaWiki mode

## 3.8.1

*2025-12-30*

**Added**

- Clicking on the position indicator in the status bar now opens the [gotoLine](https://codemirror.net/docs/ref/#search.gotoLine) panel
- Allow users to specify the [jsDelivr CDN](https://www.jsdelivr.com/network)
- Allow users to specify the version of [Monaco-Wiki](https://www.npmjs.com/package/monaco-wiki) when using the Monaco editor on a MediaWiki site
- New keyboard shortcut to open the [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site: `Ctrl` + `Shift` + `,`/`Cmd` + `Shift` + `,`

**Fixed**

- Temporarily fix an upstream issue when composing text with an IME next to a [matched bracket](./README.md#bracketmatching)
- Diagnostics from [Extension:Linter](https://www.mediawiki.org/wiki/Extension:Linter) now [match the page title](https://en.wikipedia.org/api/rest_v1/#/Transforms/post_transform_wikitext_to_html__title_) on a WMF-hosted site

## 3.7.1

*2025-12-19*

**Added**

- New [WikiEditor](./mw/README.md#wikieditor) toolbar button to toggle the [autocompletion](./README.md#autocompletion) extension on a MediaWiki site

**Fixed**

- Show correct [WikiEditor](./mw/README.md#wikieditor) toolbar buttons for non-MediaWiki modes on a MediaWiki site
- The [lint](./README.md#lint) extension when there have been multiple editors with the same language mode

## 3.7.0

*2025-12-18*

**Added**

- When enabling the [lint](./README.md#lint) extension, the action buttons in the status bar now show tooltips for auto-fix suggestions in the JavaScript mode
- The [bracketMatching](./README.md#bracketmatching) extension now partially supports selecting the content inside matching brackets with double-click

**Fixed**

- The [openLinks](./README.md#openlinks) extension now uses a more precise method to detect the position of the click event in the MediaWiki mode

**Changed**

- The gutter marker for the [codeFolding](./README.md#codefolding) extension is now placed closest to the content area

## 3.6.7

*2025-12-16*

**Changed**

- The [lint](./README.md#lint) extension now uses [`messageId`](https://eslint.org/docs/v8.x/extend/custom-rules#suggestion-messageids) as labels for auto-fix suggestions in the JavaScript mode

## 3.6.6

*2025-12-08*

**Changed**

- [WikiEditor](./mw/README.md#wikieditor) toolbar buttons should always be added if there is already a toolbar on a MediaWiki site

**Removed**

- The [lint](./README.md#lint) extension no longer supports [WikiParser-Node](https://www.npmjs.com/package/wikiparser-node) before v1.16

## 3.6.5

*2025-11-20*

**Fixed**

- External links with `<tvar>` tags in the MediaWiki mode
- [Autocompletion](./README.md#autocompletion) for `<math>` and `<chem>` tags should not suggest HTML attributes except `id` in the MediaWiki mode
- The [wikiEditor](./mw/README.md#wikieditor) extension may add duplicate buttons to the toolbar in some cases on a MediaWiki site

## 3.6.4

*2025-11-09*

**Added**

- On a MediaWiki site, the static method [`fromTextArea`](./mw/README.md#fromtextarea) now takes an optional parameter to specify additional extensions to be enabled

## 3.6.3

*2025-11-08*

**Added**

- Background color for `<ref>` tags in the MediaWiki mode

**Fixed**

- Diagnostics from [Extension:Linter](https://www.mediawiki.org/wiki/Extension:Linter) are now deduplicated on a WMF-hosted site
- The [WikiEditor](./mw/README.md#wikieditor) toolbar button to fold all `<ref>` and `<references>` tags now only unfolds all `<ref>` and `<references>` tags on a second click in the MediaWiki mode on a MediaWiki site
- The [autocompletion](./README.md#autocompletion) extension and [openLinks](./README.md#openlinks) extension for gallery images on a MediaWiki site

## 3.6.2

*2025-11-04*

**Fixed**

- Stylelint quick fixes for the MediaWiki mode

## 3.6.1

*2025-10-30*

**Changed**

- The [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site is now styled as `z-index: 1002`
- Improved link suggestions in the [autocompletion](./README.md#autocompletion) extension on a MediaWiki site

## 3.6.0

*2025-10-22*

**Added**

- The [refHover](./README.md#refhover) extension now highlights the Wikitext syntax in the tooltip in the MediaWiki mode
- The [hover](./README.md#hover) extension now also supports template names if [Extension:TemplateData](https://www.mediawiki.org/wiki/Extension:TemplateData) is installed on a MediaWiki site

## 3.5.2

*2025-10-18*

**Added**

- New [Scribunto library](https://www.mediawiki.org/wiki/Extension:Scribunto/Lua_reference_manual#Scribunto_libraries) functions in the Lua mode
- When clicking on a lint tooltip, the associated range is now selected
- Behavior switches with full-width underscores (`＿＿`) in the MediaWiki mode

**Changed**

- Configurations for [Extension:Linter](https://www.mediawiki.org/wiki/Extension:Linter) are now listed in a dedicated tab in the [preference dialog](./mw/README.md#preference-dialog) on a WMF-hosted site

## 3.5.1

*2025-10-15*

**Added**

- The [preference dialog](./mw/README.md#preference-dialog) now includes configurations for [Extension:Linter](https://www.mediawiki.org/wiki/Extension:Linter) on a WMF-hosted site

## 3.5.0

*2025-09-29*

**Added**

- Content inside `<translate>` tags is now highlighted in the MediaWiki mode
- Wikitext linting with [Extension:Linter](https://www.mediawiki.org/wiki/Extension:Linter) on a WMF-hosted site

**Changed**

- Link or template suggestions in the [autocompletion](./README.md#autocompletion) extension are now re-triggered on typing on a WMF-hosted site

## 3.4.2

*2025-08-21*

**Fixed**

- Vendor prefix for [`mask`](https://developer.mozilla.org/en-US/docs/Web/CSS/mask) CSS properties

## 3.4.1

*2025-08-25*

**Fixed**

- Color of the close button of panels in the dark theme
- Linter configurations for the mixed MediaWiki-HTML mode
- Conflicting styles between [highlightWhitespace](./README.md#highlightwhitespace) and [bracketMatching](./README.md#bracketmatching) in the MediaWiki mode and the dark theme
- Stylelint for inline CSS in the Vue mode and the mixed MediaWiki-HTML mode
- Stylelint quick fixes for the MediaWiki mode

**Changed**

- Language-specific styles are now implemented with [`EditorView.theme`](https://codemirror.net/docs/ref/#view.EditorView^theme) instead of global CSS rules
- [`getNodeAt`](./README.md#getnodeat) now returns the [innermost overlaid node](https://lezer.codemirror.net/docs/ref/#common.Tree.resolveInner) in the Vue mode and the mixed MediaWiki-HTML mode

## 3.3.0

*2025-08-23*

**Added**

- New method: [`setTheme`](./README.md#settheme) to set the theme of the editor
- New theme: [nord](./README.md#nord)

**Fixed**

- Missing [highlightSpecialChars](./README.md#highlightspecialchars) extension

## 3.2.0

*2025-08-19*

**Added**

- New method: [`hasPreference`](./README.md#haspreference)
- The [escape](./README.md#escape) extension now adds menu items to the status bar
- The Vue language mode is added back to the pre-bundled version for the MediaWiki sites

**Changed**

- The mixed MediaWiki-HTML mode is now parsed as an [LRLanguage](https://codemirror.net/docs/ref/#language.LRLanguage) with improved language support, including a linter

**Removed**

- JSON inside `<templatedata>`, `<mapframe>`, `<maplink>` and `<graph>` tags in the MediaWiki mode is no longer highlighted

## 3.1.0

*2025-08-14*

**Added**

- The [escape](./README.md#escape) extension now supports escaping with magic words `{{!}}` and `{{=}}` in the MediaWiki mode
- Granular control over the bundled [extensions](./README.md#extensions)
- Fix-all actions for WikiLint diagnostics in the MediaWiki mode

## 3.0.3

*2025-08-09*

**Fixed**

- Downgrade the [@codemirror/view](https://www.npmjs.com/package/@codemirror/view) package to [v6.38.0](https://codemirror.net/docs/changelog/#%40codemirror%2Fview-6.38.0-(2025-06-27)) to fix [macOS keyboard shortcuts with `Alt`](https://github.com/codemirror/dev/issues/1597)

## 3.0.2

*2025-08-08*

**Fixed**

- The range of quick fixes for Stylelint errors in the MediaWiki mode

## 3.0.1

*2025-08-05*

**Removed**

- The pre-bundled version for the MediaWiki sites no longer supports the Vue language mode to reduce the bundle size

## 3.0.0

*2025-08-04*

**Added**

- Language support for Vue
- Quick fixes for Stylelint errors are now available in the MediaWiki mode when the [lint](./README.md#lint) extension is enabled
- Alternative keyboard shortcut for subscript in the MediaWiki mode: `Ctrl` + `,`

**Fixed**

- Load the [wikiEditor](./mw/README.md#wikieditor) extension even when the API request fails on a MediaWiki site

**Changed**

- The tagMatching extension is now merged with the [bracketMatching](./README.md#bracketmatching) extension
- All language modes now need explicit [registration](./README.md#language-modes)
- The argument type of [`lint`](./README.md#lint) and the return type of [`getLinter`](./README.md#getlinter) are now changed to `(state: EditorState) => Diagnostic[] | Promise<Diagnostic[]>` to support nested language modes, e.g., Vue
- `<img>` is now highlighted as an extension tag in the MediaWiki mode

## 2.31.0

*2025-07-22*

**Added**

- [`setContent`](./README.md#setcontent) now accepts a second parameter to force the content to be set in the read-only mode
- When used on a MediaWiki site, the Stylelint configuration is now respected in the MediaWiki mode

**Fixed**

- Conversion flags cannot be set multiple times in the MediaWiki mode
- Table cell syntax has a higher precedence than link text in the MediaWiki mode

**Changed**

- Templates with `subst` or `safesubst` modifiers are now highlighted as templates in the MediaWiki mode
- [`defaultLint`](./mw/README.md#defaultlint) no longer accepts a second parameter on a MediaWiki site

## 2.30.3

*2025-07-11*

**Changed**

- Migrate from [markdown-it](https://www.npmjs.com/package/markdown-it) to [marked](https://marked.js.org/) for the [hover](./README.md#hover) extension

## 2.30.2

*2025-07-09*

**Fixed**

- Hide the [WikiEditor](./mw/README.md#wikieditor) search button when the [CodeEditor](https://www.mediawiki.org/wiki/Extension:CodeEditor) is active on a MediaWiki site

## 2.30.1

*2025-07-04*

**Fixed**

- Race condition when loading the i18n data on a MediaWiki site

**Changed**

- Smart indentation is now enforced

## 2.30.0

*2025-07-03*

**Added**

- New keyboard shortcut `Mod` + `Alt` + `,` to fold all `<ref>` and `<references>` tags in the MediaWiki mode
- New [WikiEditor](./mw/README.md#wikieditor) toolbar button to fold all `<ref>` and `<references>` tags in the MediaWiki mode on a MediaWiki site

**Fixed**

- Prevent text changes when the textarea is read-only
- [Autocompletion](./README.md#autocompletion) for some closing extension tags including `</references>` in the MediaWiki mode

## 2.29.2

*2025-06-24*

**Added**

- The [bracketMatching](./README.md#bracketmatching) extension now also highlights the enclosing brackets

**Fixed**

- The [wikiEditor](./mw/README.md#wikieditor) extension if [Extension:CodeEditor](https://www.mediawiki.org/wiki/Extension:CodeEditor) is not installed on a MediaWiki site

## 2.28.2

*2025-06-21*

**Added**

- Add a search button to the [WikiEditor](./mw/README.md#wikieditor) toolbar for the JavaScript, CSS, JSON and Lua modes on a MediaWiki site
- New method: [`destroy`](./README.md#destroy)

**Fixed**

- Hide the CodeMirror button in the [WikiEditor](./mw/README.md#wikieditor) toolbar when the [CodeEditor](https://www.mediawiki.org/wiki/Extension:CodeEditor) is active on a MediaWiki site
- [CodeFolding](./README.md#codefolding) for the Lua mode with empty lines

## 2.28.0

*2025-06-18*

**Added**

- Snippet [autocompletion](./README.md#autocompletion) for the Lua mode
- Additional [lint](./README.md#lint) rules for the `sanitized-css` pages on a MediaWiki site
- Smart indentation for JavaScript, CSS, Lua and JSON modes
- More [WikiEditor](./mw/README.md#wikieditor) toolbar buttons for the JavaScript, CSS, JSON and Lua modes
- New method: [`setLineWrapping`](./README.md#setlinewrapping)

**Fixed**

- The CodeMirror editors in the [preference dialog](./mw/README.md#preference-dialog) are now localized when used on a MediaWiki site

**Changed**

- [WikiEditor](./mw/README.md#wikieditor) toolbar buttons are now hidden if the textarea element is read-only or the language is not MediaWiki on a MediaWiki site
- The [wikiEditor](./mw/README.md#wikieditor) extension now also adds buttons to a pre-existing toolbar on a MediaWiki site

## 2.27.2

*2025-06-16*

**Added**

- Substitution of magic words starting with `#` in the MediaWiki mode
- [Autocompletion](./README.md#autocompletion) for the Lua mode

**Fixed**

- Error tolerance for wrong converter flags in the MediaWiki mode
- External links in language conversion syntax in the MediaWiki mode
- Missing styles for the sublanguage modes in the MediaWiki mode

## 2.26.0

*2025-06-12*

**Added**

- [Autocompletion](./README.md#autocompletion) for magic words, tag names, tag attributes, image keywords and URL protocols in the MediaWiki mode can now be explicitly triggered

**Fixed**

- Free external links following wikitext syntax in the MediaWiki mode
- [Autocompletion](./README.md#autocompletion) in a template argument and table cells in the MediaWiki mode

## 2.25.6

*2025-06-07*

**Fixed**

- Leading space followed by comments will not be highlighted as a `<pre>` tag in the MediaWiki mode
- Self-closing HTML tags (e.g., `<li/>`) in the tagMatching extension in the MediaWiki mode

## 2.25.5

*2025-05-30*

**Fixed**

- The `line-height` CSS property of the status bar is now set to `1.4`

## 2.25.4

*2025-05-26*

**Fixed**

- The [wikiparse](https://github.com/bhsd-harry/wikiparser-node/wiki/wikiparse) configuration is always loaded for the extensions [hover](./README.md#hover), [inlayHints](./README.md#inlayhints), [refHover](./README.md#refhover) and [signatureHelp](./README.md#signaturehelp) when used on a MediaWiki site

## 2.25.3

*2025-05-23*

**Fixed**

- The status bar should only provide auto-fix suggestions for `fix` actions

## 2.25.2

*2025-05-22*

**Fixed**

- Stylelint reports a wrong range for the `no-empty-source` rule

## 2.25.1

*2025-05-20*

**Added**

- A new option to fix all occurrences of a selected rule in the [lint](./README.md#lint) extension
- User-defined ESLint configurations can now extend [`eslint:recommended`](https://eslint.org/docs/v8.x/use/configure/configuration-files#using-eslintrecommended) in the [lint](./README.md#lint) extension

**Fixed**

- The status bar is unclickable when there is no problem detected in the [lint](./README.md#lint) extension

## 2.25.0

*2025-05-17*

**Added**

- Stylelint now provides auto-fix suggestions
- A new status bar for the [lint](./README.md#lint) extension

## 2.24.2

*2025-04-16*

**Fixed**

- Required sorting of [inlayHints](./README.md#inlayhints) in the MediaWiki mode
- Highlighting of `<`, `{` and `&` in table attribute values in the MediaWiki mode
- The handling of unicode numbers in the MediaWiki mode

## 2.24.1

*2025-04-11*

**Fixed**

- [Autocompletion](./README.md#autocompletion) for media links on a MediaWiki site
- `<includeonly>` and `<noinclude>` tags in link or template page names in the MediaWiki mode

## 2.24.0

*2025-04-07*

**Fixed**

- CSS conflict with the [CodeMirror 6 extension](https://www.mediawiki.org/wiki/Extension:CodeMirror) on a MediaWiki site
- [Autocompletion](./README.md#autocompletion) for parser functions such as `localurl`, `int` and `msgnw` on a MediaWiki site
- [Autocompletion](./README.md#autocompletion) for the parser function `#invoke` now excludes documentation pages on a MediaWiki site
- The [openLinks](./README.md#openlinks) extension for `<templatestyles>` on a MediaWiki site
- Disallow nested `<onlyinclude>` in the MediaWiki mode

## 2.23.2

*2025-03-25*

**Added**

- The [openLinks](./README.md#openlinks) extension now supports more parser functions when used on a MediaWiki site

**Fixed**

- The redirection syntax can be multiline but only appears at the start of the document in the MediaWiki mode

**Changed**

- The [openLinks](./README.md#openlinks) extension is now only triggered by a main button click on text with underline

## 2.23.1

*2025-03-15*

**Fixed**

- Only function hooks are allowed to take parameters
- Localized parser functions with a full-width colon `：` instead of a half-width colon `:`

## 2.23.0

*2025-03-08*

**Added**

- Stylelint integration for Wikitext

**Fixed**

- Changes in ESLint/Stylelint configurations now take effects immediately (after any editing) on a MediaWiki site

## 2.22.1

*2025-02-27*

**Fixed**

- Incompatibility with [WikiParser-Node](https://www.npmjs.com/package/wikiparser-node) v1.16

## 2.22.0

*2025-02-26*

**Added**

- New extension option for the MediaWiki mode: [inlayHints](./README.md#inlayhints)

## 2.21.1

*2025-02-22*

**Added**

- New extension options for the MediaWiki mode: [hover](./README.md#hover) and [signatureHelp](./README.md#signaturehelp)

**Fixed**

- `{{名字空间}}` and `{{命名空間}}` are now correctly highlighted as `{{NAMESPACE}}` in the MediaWiki mode
- The [autocompletion](./README.md#autocompletion) extension now inserts `>` if necessary when completing a closing tag and in the MediaWiki mode
- The [wikiparse](https://github.com/bhsd-harry/wikiparser-node/wiki/wikiparse) configuration for variables when used on a MediaWiki site

**Changed**

- The Wikitext language service for the Monaco editor on a MediaWiki site is now provided by [Monaco-Wiki](https://www.npmjs.com/package/monaco-wiki)

**Removed**

- The [autocompletion](./README.md#autocompletion) extension no longer suggests `name` or `group` attributes of `<ref>` in the MediaWiki mode

## 2.20.3

*2025-02-01*

**Fixed**

- URI-encoded illegal characters in link targets in the MediaWiki mode
- Warn URI encoding in template names in the MediaWiki mode

## 2.20.1

*2025-01-15*

**Fixed**

- Alignment of the line number gutter for RTL text
- Parser functions without a leading `#` now require at least one argument in the MediaWiki mode
- The CodeMirror editor now inherits the border of the textarea element

## 2.19.10

*2025-01-13*

**Added**

- The [allowMultipleSelections](./README.md#allowmultipleselections) extension now also enables rectangular selections by holding the `Alt` key
- The [autocompletion](./README.md#autocompletion) and [openLinks](./README.md#openlinks) extensions now also support the parser function `filepath` when used on a MediaWiki site

**Fixed**

- The [autocompletion](./README.md#autocompletion) extension will now keep the case of the first letter of wikilink suggestions in the MediaWiki mode

## 2.19.9

*2025-01-08*

**Changed**

- Keyboard shortcuts for headings now work for a single empty line in the MediaWiki mode
- When a very long line contains an unclosed extension tag in the MediaWiki mode, the tag is assumed to be closed on the same line

## 2.19.8

*2025-01-07*

**Fixed**

- Keyboard shortcuts for headings should ignore empty lines in the MediaWiki mode
- Keyboard shortcuts for `<sup>` in the MediaWiki mode

**Changed**

- Keyboard shortcuts for `<s>` is now `Ctrl` + `Shift` + `5` on Mac in the MediaWiki mode
- The [closeBrackets](./README.md#closebrackets) extension no longer automatically closes brackets before `:` and `;` in the MediaWiki mode

## 2.19.7

*2024-12-24*

**Added**

- Formatting keyboard shortcuts for the MediaWiki mode

**Fixed**

- The [codeFolding](./README.md#codefolding) extension for zero-line sections in the MediaWiki mode, since [v2.13.0](#2130)
- The [codeFolding](./README.md#codefolding) extension now will not hide the line of table end in the MediaWiki mode

## 2.19.6

*2024-12-20*

**Added**

- The link parameter of an image is now highlighted with underline in the MediaWiki mode
- The [openLinks](./README.md#openlinks) extension now also supports the link parameter of an image in the MediaWiki mode on a MediaWiki site

**Fixed**

- Extensions including tagMatching, [codeFolding](./README.md#codefolding) and [refHover](./README.md#refhover) when there are neighboring tags in the MediaWiki mode, since [v2.18.13](#21813)
- Extensions including [codeFolding](./README.md#codefolding) and [autocompletion](./README.md#autocompletion) when there are neighboring template brackets in the MediaWiki mode, since [v2.18.13](#21813)
- Language conversion syntax inside `<pre>` should not be highlighted if no language variants are specified in the MediaWiki mode

**Changed**

- `{{}}` without a non-whitespace character inside is now highlighted as plain text in the MediaWiki mode
- The openExtLinks extension for the MediaWiki mode is now renamed to [openLinks](./README.md#openlinks)
- When the [openLinks](./README.md#openlinks) extension is enabled, the MediaWiki-style links will have a `cursor: pointer` style only when the `Ctrl`/`Cmd` key is pressed

## 2.19.4

*2024-12-17*

**Fixed**

- The [openLinks](./README.md#openlinks) extension should only be triggered by a main button click
- Conflict between the [openExtLinks](./README.md#openlinks) extension and the [allowMultipleSelections](./README.md#allowmultipleselections) extension

## 2.19.3

*2024-12-11*

**Added**

- New extension option for the MediaWiki mode: [openExtLinks](./README.md#openlinks)

**Fixed**

- `jquery.textSelection` implementation for the Monaco editor on a MediaWiki site
- Cursor style for magic links in the MediaWiki mode when the [openLinks](./README.md#openlinks) extension is enabled on a MediaWiki site

**Changed**

- The `Tab` key now indents the current line

## 2.19.2

*2024-12-05*

**Fixed**

- Highlighting of apostrophes in different table cells in one line in the MediaWiki mode
- Incompatibility with the [WikiEditor](./mw/README.md#wikieditor) heading tool when using the Monaco editor on a MediaWiki site

**Changed**

- The [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site is now styled as `z-index: 801`
- The preferences button from the [WikiEditor](./mw/README.md#wikieditor) toolbar is now hidden when the CodeMirror editor is off

## 2.19.1

*2024-12-04*

**Added**

- `Ctrl` + `Shift` + `z` now triggers the redo command on Windows
- When the [wikiEditor](./mw/README.md#wikieditor) extension is enabled, a button is added to the toolbar to switch on/off the CodeMirror/Monaco editor

**Fixed**

- Fix for the incoming [temporary accounts](https://www.mediawiki.org/wiki/Trust_and_Safety_Product/Temporary_Accounts) on a MediaWiki site

**Changed**

- The font preference on a MediaWiki site now applies to the CodeMirror editor
- The [bracketMatching](./README.md#bracketmatching) extension now also applies to CJK full-width brackets in the MediaWiki mode

## 2.18.13

*2024-11-30*

**Fixed**

- Detection of `<ref>` definitions with non-empty content for a Monaco editor

## 2.18.12

*2024-11-20*

**Changed**

- The Lua linter is now based on [Luacheck](https://github.com/lunarmodules/luacheck) instead of luaparse

## 2.18.9

*2024-11-19*

**Changed**

- The [autocompletion](./README.md#autocompletion) and [openLinks](./README.md#openlinks) extensions now also support widget pages when used on a MediaWiki site
- The Lua linter now warns about the use of global variables

## 2.18.8

*2024-11-13*

**Changed**

- The [openLinks](./README.md#openlinks) extension for a Monaco editor now also supports the `cite` HTML attribute and MediaWiki-style external links

## 2.18.7

*2024-11-09*

**Fixed**

- The [colorPicker](./README.md#colorpicker) extension for RGB and HSL colors

## 2.18.6

*2024-11-02*

**Fixed**

- Language conversion inside `<pre>` in the MediaWiki mode
- Braces are now highlighted inside `<references>` in the MediaWiki mode

## 2.18.5

*2024-11-02*

**Added**

- Always highlight the active line gutters
- Improved highlighting of `<pre>` in the MediaWiki mode

**Changed**

- The [colorPicker](./README.md#colorpicker) extension now works for argument default values in the MediaWiki mode
- HTML comments instead of braces are now highlighted inside `<inputbox>` in the MediaWiki mode

## 2.18.3

*2024-10-30*

**Fixed**

- The [colorPicker](./README.md#colorpicker) extension now shows a gray outline for the color picker

## 2.18.2

*2024-10-28*

**Changed**

- The [colorPicker](./README.md#colorpicker) extension now works for parameter values in the MediaWiki mode

## 2.18.0

*2024-10-26*

**Added**

- New extension option: [colorPicker](./README.md#colorpicker)

## 2.17.5

*2024-10-21*

**Added**

- Highlight JSON code blocks in the MediaWiki mode

**Fixed**

- The [openLinks](./README.md#openlinks) extension now correctly detects page names with HTML/URL encoding in the MediaWiki mode
- Language conversion in table cells in the MediaWiki mode

## 2.17.4

*2024-08-24*

**Added**

- [Autocompletion](./README.md#autocompletion) for the `group` attribute of `<ref>` and `<references>` in the MediaWiki mode

**Fixed**

- `#` in an HTML entity should not be regarded as link fragment in the MediaWiki mode

## 2.17.3

*2024-08-17*

**Added**

- [Autocompletion](./README.md#autocompletion) for the `follow` and `extends` attributes of `<ref>` in the MediaWiki mode
- The [openLinks](./README.md#openlinks) extension now also supports the `src` attribute of the `<templatestyles>` tag

## 2.17.2

*2024-08-16*

**Added**

- The [openLinks](./README.md#openlinks) extension can now be triggered by clicking on the link fragment
- [Autocompletion](./README.md#autocompletion) for the `name` attribute of `<ref>` in the MediaWiki mode
- Table syntax using templates `{{(!}}`, `{{!)}}`, `{{!-}}`, `{{!+}}` and `{{!!}}` in the MediaWiki mode

**Fixed**

- The [openLinks](./README.md#openlinks) extension during editing on a MediaWiki site
- Font size of the [gotoLine](https://codemirror.net/docs/ref/#search.gotoLine) panel

## 2.17.1

*2024-08-04*

**Added**

- New extension option: [refHover](./README.md#refhover)

**Fixed**

- The tagMatching extension now ignores the case of the tag name

## 2.16.0

*2024-08-02*

**Added**

- `CodeMirror` constructor now takes an optional string argument for the page title on a MediaWiki site

**Fixed**

- The background color of specific tokens in the MediaWiki mode is now semi-transparent

**Changed**

- [Autocompletion](./README.md#autocompletion) that requires MediaWiki api is now triggered by `Shift` + `Enter`

## 2.15.5

*2024-07-29*

**Added**

- Highlight parameter names for parser functions `#tag` and `#switch` in the MediaWiki mode

**Fixed**

- Remove comments and ignore [invalid page names](https://www.mediawiki.org/wiki/Manual:Page_title#Naming_restrictions) in the [openLinks](./README.md#openlinks) extension for a Monaco editor used on a MediaWiki site
- Redirection syntax can have leading whitespace in the MediaWiki mode

## 2.15.3

*2024-07-13*

**Added**

- [`prefer`](./README.md#prefer) now partially works with the Monaco editor
- Support for `jquery.textSelection` with multiple selections of a Monaco editor when used on a MediaWiki site
- New extension options: [highlightSelectionMatches](./README.md#highlightselectionmatches) and [scrollPastEnd](./README.md#scrollpastend)
- When used on a MediaWiki site, the [useMonaco](./mw/README.md#usemonaco) preference can be set for individual languages

**Fixed**

- Unreachable Monaco editors will be disposed on a MediaWiki site

## 2.14.9

*2024-07-10*

**Fixed**

- Fix highlighting of language conversion in the MediaWiki mode

## 2.14.7

*2024-06-13*

**Added**

- Bidi isolation for template parameters in the MediaWiki mode

**Fixed**

- Indentation of the nested CSS/JavaScript/Lua modes in the MediaWiki mode

**Changed**

- When the [escape](./README.md#escape) extension is enabled but there is no selection, [indentMore](https://codemirror.net/docs/ref/#commands.indentMore) and [indentLess](https://codemirror.net/docs/ref/#commands.indentLess) keyboard shortcuts will take effect
- The tooltip of the [codeFolding](./README.md#codefolding) extension will be hidden when typing and semi-transparent unless hovered

## 2.14.6

*2024-06-11*

**Added**

- Highlight CSS/JavaScipt/Lua code blocks in the MediaWiki mode

**Fixed**

- Text direction of the panels
- Nested CSS and JavaScript modes in the mixed MediaWiki-HTML mode, since [v2.13.0](#2130)

## 2.14.5

*2024-06-07*

**Added**

- Bidi isolation for HTML/extension tags and table attributes in the MediaWiki mode
- New keyboard shortcut `Mod` + `Shift` + `X` to toggle between LTR and RTL

**Fixed**

- `1 px` as a valid image size in the MediaWiki mode

## 2.14.4

*2024-06-06*

**Added**

- Automatically close the lint panel when there are no errors

## 2.14.3

*2024-06-04*

**Added**

- [CodeFolding](./README.md#codefolding) for tables in the MediaWiki mode

**Fixed**

- Nested tables led by `\t` in the MediaWiki mode

## 2.14.2

*2024-05-29*

**Fixed**

- Ignore `:` inside HTML tags in the MediaWiki mode
- Lines following a very long line containing extension tags in the MediaWiki mode

**Changed**

- Behavior changed for closing tags in a wrong order in the MediaWiki mode

## 2.14.1

*2024-05-28*

**Added**

- Highlight tag and table attribute values in the MediaWiki mode

## 2.14.0

*2024-05-27*

**Added**

- Extension modes for `<references>`, `<inputbox>` and `<gallery>` in the MediaWiki mode
- Magic links (RFC, PMID and ISBN) and [openLinks](./README.md#openlinks) support in the MediaWiki mode
- Highlight image size in the MediaWiki mode
- [Autocompletion](./README.md#autocompletion) for table cell attributes when explicitly triggered in the MediaWiki mode
- Highlight language conversion in the MediaWiki mode

**Fixed**

- `|` and `=` in HTML tag attributes inside a template or parser function argument in the MediaWiki mode
- `|` inside a variable default value in the MediaWiki mode
- Allow extension tags in HTML tag attributes in the MediaWiki mode
- No wikilink in table cell attributes in the MediaWiki mode
- Tags in template names in the MediaWiki mode
- Non-existent magic words such as `toString` and `__proto__` in the MediaWiki mode
- `<!-->` in the MediaWiki mode
- Leading whitespace (e.g., `\t`) of a table in the MediaWiki mode
- `[[]]` in a file link in the MediaWiki mode
- Allow section headers, horizontal rules and tables in a file link in the MediaWiki mode
- Allow section headers in template arguments in the MediaWiki mode

**Changed**

- Treat `onlyinclude`, `includeonly` and `noinclude` as extension tags in the MediaWiki mode
- Break variable name syntax at SOL in the MediaWiki mode
- New CSS class `cm-mw-table-th` for table header cells in the MediaWiki mode

## 2.13.1

*2024-05-21*

**Fixed**

- [Autocompletion](./README.md#autocompletion) for external links inside a file link in the MediaWiki mode
- Some invalid section header syntax in the MediaWiki mode
- Allow templates in HTML tag attributes in the MediaWiki mode
- `|` delimiter in an external link or a table inside a template or parser function argument in the MediaWiki mode
- `=` in an external link or a table inside a template argument in the MediaWiki mode

## 2.13.0

*2024-05-18*

**Added**

- [CodeFolding](./README.md#codefolding) for sections in the MediaWiki mode
- [Parser tests](https://bhsd-harry.github.io/codemirror-mediawiki/tests.html)

**Fixed**

- [CodeFolding](./README.md#codefolding) keyboard shortcuts in the MediaWiki mode
- Double brackets followed by a valid URL protocol should be an external link in the MediaWiki mode
- Template argument names are now correctly highlighted in the MediaWiki mode
- `<` breaks the wikilink syntax in the MediaWiki mode
- Table cell attributes are now correctly highlighted and [autocompleted](./README.md#autocompletion) in the MediaWiki mode
- Page name of a file link now contains the namespace in the MediaWiki mode

**Changed**

- MediaWiki tokenizer reworked to mimic the parser more closely
- New CSS class `cm-mw-table-delimiter2` for `|` delimiter within a table cell in the MediaWiki mode

## 2.12.6

*2024-05-11*

**Added**

- [OpenLinks](./README.md#openlinks) now also includes fragment of wikilinks in the MediaWiki mode

**Fixed**

- [Autocompletion](./README.md#autocompletion) for subpage name and page name containing `_` in the MediaWiki mode

**Removed**

- Highlighting of HTML entities in page names in the MediaWiki mode

## 2.12.5

*2024-05-09*

**Fixed**

- Fix the [wikiparse](https://github.com/bhsd-harry/wikiparser-node/wiki/wikiparse) configuration when used on a MediaWiki site

## 2.12.4

*2024-05-09*

**Added**

- [Autocompletion](./README.md#autocompletion) for extension tag attributes in the MediaWiki mode

## 2.12.3

*2024-05-08*

**Added**

- [Autocompletion](./README.md#autocompletion) for HTML tag attributes in the MediaWiki mode

**Fixed**

- Exclude nested extension tags from [autocompletion](./README.md#autocompletion) in the MediaWiki mode

## 2.12.2

*2024-05-07*

**Added**

- [Autocompletion](./README.md#autocompletion) for URL protocols and image parameters in the MediaWiki mode
- [CodeFolding](./README.md#codefolding) for extension tags with specified modes in the MediaWiki mode
- Highlighting of redirection and image parameters in the MediaWiki mode

**Fixed**

- Self-closing extension tags with `/` in its attributes in the MediaWiki mode

**Removed**

- Extra `cm-mw-tag-*` HTML classes, except for `cm-mw-tag-pre` and `cm-mw-tag-nowiki`, are removed in the MediaWiki mode

## 2.12.1

*2024-05-05*

**Added**

- Template parameter [autocompletion](./README.md#autocompletion) in the MediaWiki mode based on the [TemplateData extension](https://www.mediawiki.org/wiki/Extension:TemplateData#API)

**Fixed**

- Fix incompatibility with [jQuery](https://api.jquery.com/jQuery.ajax/#jQuery-ajax-settings-settings) < 3.4

**Changed**

- [Autocompletion](./README.md#autocompletion) for MediaWiki parser functions starting with `#` is now automatically triggered

## 2.12.0

*2024-05-04*

**Added**

- Highlight the module page name in the MediaWiki mode
- Wikilink, template and module [autocompletion](./README.md#autocompletion) in the MediaWiki mode based on the [opensearch API](https://www.mediawiki.org/wiki/API:Opensearch)
- When used on a MediaWiki site, the [openLinks](./README.md#openlinks) extension now also opens module pages
- [CodeFolding](./README.md#codefolding) now also supports folding of parser functions and extension tags in the MediaWiki mode

**Fixed**

- Allow spaces in the parser function name in the MediaWiki mode

**Changed**

- [Autocompletion](./README.md#autocompletion) for MediaWiki parser functions is now only triggered by `Ctrl` + `Space`

## 2.11.3

*2024-05-02*

**Added**

- [CodeFolding](./README.md#codefolding) for Lua
- Improved [autocompletion](./README.md#autocompletion) for CSS base on the browser [`CSS.supports()`](https://developer.mozilla.org/en-US/docs/Web/API/CSS/supports_static) static method

**Fixed**

- [`visible`](./README.md#visible) is corrected for the Monaco editor

## 2.11.2

*2024-05-02*

**Fixed**

- On a MediaWiki site, the static method [`fromTextArea`](./mw/README.md#fromtextarea) now returns a `Promise` that resolves when the editor is initialized

## 2.11.1

*2024-05-01*

**Added**

- [Autocompletion](./README.md#autocompletion) for JavaScript now includes the [scopeCompletionSource](https://github.com/codemirror/lang-javascript#user-content-scopecompletionsource)
- New extension option: [useMonaco](./mw/README.md#usemonaco)

**Changed**

- Changes to the editor now trigger the `input` event on the textarea element

## 2.10.0

*2024-04-25*

**Added**

- [Autocompletion](./README.md#autocompletion) and [codeFolding](./README.md#codefolding) for CSS and JavaScript modes

**Changed**

- The [lint](./README.md#lint) extension will not scroll to the panel after initialization

## 2.9.5

*2024-04-19*

**Fixed**

- Fix a style conflict with MediaWiki's [CodeMirror 5 extension](https://www.mediawiki.org/wiki/Extension:CodeMirror/5)
- Fix inconsistency with [ESLint v9](https://eslint.org/blog/2024/04/eslint-v9.0.0-released/)

## 2.9.4

*2024-04-17*

**Fixed**

- [Autocompletion](./README.md#autocompletion) for behavior switches and extension tags in the MediaWiki mode

## 2.9.3

*2024-04-04*

**Added**

- The textarea element now dispatches relevant events when the editor is focused or blurred

## 2.9.2

*2024-04-01*

**Fixed**

- In the MediaWiki mode, `<` now breaks the HTML tag syntax
- Highlight template argument names containing special characters in the MediaWiki mode, since [v2.8.3](#283)

## 2.9.1

*2024-03-20*

**Fixed**

- Fix invalid `\\:` escaping in `MwConfig.urlProtocols` in the MediaWiki mode, since [v2.8.3](#283)

## 2.8.3

*2024-03-15*

**Added**

- Syntax like `;a:b` in the MediaWiki mode is now correctly highlighted
- Text after `;` in the MediaWiki mode is now highlighted in bold
- Highlighting syntax at SOL in variable default values and parser function/template arguments in the MediaWiki mode

**Fixed**

- Apostrophes in wikilinks are now correctly highlighted in the MediaWiki mode
- Allow comments in template names in the MediaWiki mode
- Allow external links in the image caption in the MediaWiki mode
- Allow special characters in the anchor of a template name in the MediaWiki mode
- Correctly highlight the `=` in a template argument in the MediaWiki mode

**Changed**

- Darker text colors in the MediaWiki mode

## 2.7.7

*2024-03-11*

**Added**

- Support for `jquery.textSelection` with multiple selections when used on a MediaWiki site

**Fixed**

- Improved tag [autocompletion](./README.md#autocompletion) in the MediaWiki mode
- Links and behavior switches are now ignored in table attributes in the MediaWiki mode
- Allow HTML comments in wikilinks in the MediaWiki mode
- Conflict between the [openLinks](./README.md#openlinks) extension and the [allowMultipleSelections](./README.md#allowmultipleselections) extension

**Changed**

- Now any Wikitext syntax will end the url of an external link in the MediaWiki mode
- Anchors in file links are now highlighted as errors in the MediaWiki mode
- The replacement function passed to [`replaceSelections`](./README.md#replaceselections-static) now has an expanded signature

## 2.7.4

*2024-03-09*

**Added**

- New keyboard shortcut for [codeFolding](./README.md#codefolding): `Ctrl` + `Alt` + `[`
- When used on a MediaWiki site, the [openLinks](./README.md#openlinks) extension now also opens external links

**Fixed**

- Behavior switches with non-ASCII characters in the MediaWiki mode
- Disallow multiline free external links in the MediaWiki mode
- Allow wikilinks in external links in the MediaWiki mode
- Allow HTML comments in template variables in the MediaWiki mode

**Changed**

- When used on a MediaWiki site, wikilinks in messages are now opened in a new tab

## 2.7.2

*2024-03-07*

**Added**

- More extension tags are now highlighted in the MediaWiki mode

**Changed**

- Now switching off the [save](./mw/README.md#save) extension will also be recorded on the user subpage, and the preference settings loaded from the user subpage will not be applied if the `save` extension is switched off

## 2.7.1

*2024-03-06*

**Fixed**

- Now [`fromTextArea`](./mw/README.md#fromtextarea) will wait to load preference settings from the user's subpage before creating the editor on a MediaWiki site

## 2.7.0

*2024-03-05*

**Added**

- When used on a MediaWiki site, users can now save their preference settings on a user subpage

**Fixed**

- When used on a MediaWiki site, loading multiple visible CodeMirror editors for one textarea element is now prohibited

## 2.6.8

*2024-03-03*

**Added**

- Spell-checking for the MediaWiki mode

**Fixed**

- When used on a MediaWiki site, the editor now correctly memorizes the scroll position after a page reload
- Syntax at SOL in a table cell in the MediaWiki mode, since [v2.6.7](#267)

## 2.6.7

*2024-03-01*

**Added**

- Fostered table content is now highlighted as errors in the MediaWiki mode

**Fixed**

- Syntax like `: {|` in the MediaWiki mode is now correctly highlighted as an indented table
- Multiline table cells in the MediaWiki mode
- Missing underline of template names in the MediaWiki mode

**Changed**

- Keyboard shortcut for [template folding](./README.md#codefolding) (`Ctrl` + `Shift` + `[`/`Cmd` + `Alt` + `[`) now resets the cursor position

## 2.6.6

*2024-02-29*

**Fixed**

- Keyboard shortcut for [template folding](./README.md#codefolding) (`Ctrl` + `Shift` + `[`/`Cmd` + `Alt` + `[`) now works wherever the tooltip is displayed

## 2.6.5

*2024-02-27*

**Fixed**

- Onclick event of the placeholder of the [codeFolding](./README.md#codefolding) extension
- Multiple WikiEditor toolbars in certain conditions

**Changed**

- Now an unmatched closing HTML tag will not influence the stack

## 2.6.4

*2024-02-26*

**Added**

- A simple linter for JSON

**Fixed**

- Unintentional change of the first checkbox due to click within the MediaWiki-site [preference dialog](./mw/README.md#preference-dialog)

## 2.6.3

*2024-02-24*

**Added**

- New static property: [`version`](./mw/README.md#version)

**Fixed**

- Luaparse now parses Lua 5.3

**Changed**

- When used on a MediaWiki site, ESLint now treats `mw`, `$` and `OO` as global variables

## 2.6.2

*2024-02-24*

**Added**

- New method: [`scrollTo`](./README.md#scrollto)
- The [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site adds new tabs for [ESLint](./mw/README.md#eslint) and [Stylelint](./mw/README.md#stylelint) configurations

**Fixed**

- In the MediaWiki mode, a valid tag name now must end with `/[>/\s]/`

## 2.6.1

*2024-02-22*

**Fixed**

- Interaction between the tagMatching extension and uncustomized extension tags

## 2.6.0

*2024-02-22*

**Added**

- The [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site adds a new tab for WikiLint configurations

## 2.5.1

*2024-02-21*

**Added**

- New extension option for the MediaWiki mode: [autocompletion](./README.md#autocompletion)
- ESLint now provides auto-fix suggestions

## 2.4.7

*2024-02-12*

**Added**

- New static method: [`getMwConfig`](./README.md#getmwconfig)

**Fixed**

- The [openLinks](./README.md#openlinks) extension now correctly detects page names with `&`

**Changed**

- The placeholder of the [codeFolding](./README.md#codefolding) extension now contains a leading `|`

## 2.4.5

*2024-02-07*

**Added**

- New extension option for the MediaWiki mode: [wikiEditor](./mw/README.md#wikieditor)

## 2.4.2

*2024-02-06*

**Added**

- New method: [`getNodeAt`](./README.md#getnodeat)

**Changed**

- The [openLinks](./README.md#openlinks) extension now utilizes the syntax tree to detect page names

## 2.4.1

*2024-02-06*

**Added**

- New extension option for the MediaWiki mode: tagMatching

## 2.3.5

*2024-02-05*

**Added**

- Keyboard shortcuts for unfold and unfold-all

**Fixed**

- Folding a long template or a nested template

## 2.3.3

*2024-02-04*

**Added**

- New method: [`localize`](./README.md#localize)
- The search dialog is now localized when used on a MediaWiki site

**Fixed**

- The keyboard shortcut for template folding now closes the tooltip

## 2.3.0

*2024-02-02*

**Added**

- New extension option for the MediaWiki mode: [codeFolding](./README.md#codefolding)
- When used on a MediaWiki site, a welcome message will be sent

## 2.2.3

*2024-02-01*

**Added**

- The MediaWiki mode now has a comment syntax: `<!--` + `-->`
- The [preference dialog](./mw/README.md#preference-dialog) on a MediaWiki site now allows for full-HTML labels

## 2.2.2

*2024-02-01*

**Added**

- New extension option for the MediaWiki mode: [escape](./README.md#escape)
- New method: [`extraKeys`](./README.md#extrakeys)
- New static method: [`replaceSelections`](./README.md#replaceselections-static)
- Now on a MediaWiki site, a user can toggle extensions on and off with a [preference dialog](./mw/README.md#preference-dialog)

**Changed**

- [`fromTextArea`](./mw/README.md#fromtextarea) now takes one more optional argument of the namespace id

## 2.1.15

*2024-01-30*

**Added**

- New extension option for the MediaWiki mode: [openLinks](./README.md#openlinks)

**Changed**

- [`prefer`](./README.md#prefer) now takes either an array of strings or an object as the argument

## 2.1.12

*2024-01-27*

**Added**

- [`defaultLint`](./mw/README.md#defaultlint) now detects the user's language preference

**Fixed**

- Now the editor and the textarea element are synced in selection, focus and scroll position when toggling

**Changed**

- [`getLinter`](./README.md#getlinter) temporarily disabling the warning of low-severity lint errors for Wikitext until the next minor version

## 2.1.11

*2024-01-22*

**Added**

- New extension option: [allowMultipleSelections](https://codemirror.net/docs/ref/#state.EditorState^allowMultipleSelections)

## 2.1.10

*2024-01-19*

**Fixed**

- A valid external link requires at least one legal character after the protocol
- Attribute delimiter of table captions and table cells
- Unmatched closing tag

## 2.1.9

*2024-01-18*

**Added**

- [LintKeymap](https://codemirror.net/docs/ref/#lint.lintKeymap)
- [`defaultLint`](./mw/README.md#defaultlint) can take a namespace id as a second argument in place of a configuration object

**Fixed**

- No more auto-focusing on the lint panel
- `'/'` in HTML and extension tag attributes, since [v2.1.0](#210)

## 2.1.8

*2024-01-17*

**Added**

- New method: [`setContent`](./README.md#setcontent)

**Changed**

- Reseting the editor size in [`toggle`](./README.md#toggle)

## 2.1.5

*2024-01-15*

**Added**

- More permitted HTML tags in the mixed MediaWiki-HTML mode

## 2.1.3

*2024-01-14*

**Added**

- New property: [`visible`](./README.md#visible)
- New method: [`toggle`](./README.md#toggle)
- [`getLinter`](./README.md#getlinter) now takes an optional configuration argument

## 2.1.2

*2024-01-13*

**Added**

- Language support for JSON
- Read-only mode
- The MediaWiki-site version now automatically detects the language on editing pages

## 2.1.0

*2024-01-13*

**Added**

- Accurate HTML entity recognition
- File link with multiple parameters and links in the caption
- `{{!}}` in table syntax
- Warning for illegal characters in link or template page names
- `<dt>` using `;`

**Fixed**

- Multiline closing extension tags
- Punctuations in free external links
- Multiple table captions
- Syntax like `[[a|[b]]]`
- HTML5 standard for invalid auto-closing tags
- Missing ground styles in some conditions
- Mistakenly recognized `<!--` (e.g., `<b!--`)
- Multiple template variable default values
- Removing the `u` flag from `MediaWiki.urlProtocols`

## 2.0.15

*2024-01-11*

**Fixed**

- Missing token styles

## 2.0.14

*2023-12-20*

**Added**

- New property: [`lang`](./README.md#lang)
- New method: [`getLinter`](./README.md#getlinter)
- First integration with [MediaWiki environment](https://doc.wikimedia.org/mediawiki-core/master/js/)

**Fixed**

- Initial scrollTop of the editor

**Changed**

- The argument type of [`lint`](./README.md#lint)

## 2.0.12

*2023-12-17*

**Added**

- New extension option: [highlightWhitespace](https://codemirror.net/docs/ref/#view.highlightWhitespace)
- The textarea element now syncs with the editor

**Fixed**

- Highlight styles for Wikitext no longer contaminate other languages
- More robust DOM structure

**Changed**

- The lint panel is now open by default

**Removed**

- `save` method

## 2.0.9

*2023-12-16*

**Added**

- Language support for Lua
- New extension options: [highlightTrailingWhitespace](https://codemirror.net/docs/ref/#view.highlightTrailingWhitespace), [bracketMatching](https://codemirror.net/docs/ref/#language.bracketMatching) and [closeBrackets](https://codemirror.net/docs/ref/#autocomplete.closeBrackets)
- New methods: [`prefer`](./README.md#prefer) and [`setIndent`](./README.md#setindent)

**Fixed**

- Initial height of the editor

## 2.0.7

*2023-12-14*

**Added**

- [CodeMirror 6](https://codemirror.net) support
- Language support for [Wikitext](https://www.mediawiki.org/wiki/Wikitext), JavaScript and CSS
- Extension options: [highlightSpecialChars](https://codemirror.net/docs/ref/#view.highlightSpecialChars) and [highlightActiveLine](https://codemirror.net/docs/ref/#view.highlightActiveLine)
