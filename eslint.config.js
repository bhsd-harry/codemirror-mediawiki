import {jsDoc, browser, extend, getOxlintConfig, dummyReDoS} from '@bhsd/code-standard';
import globals from 'globals';

jsDoc.settings.jsdoc.structuredTags ??= {};
jsDoc.settings.jsdoc.structuredTags.test = {
	name: false,
	type: false,
};

const config = getOxlintConfig(extend(
	jsDoc,
	browser,
	dummyReDoS,
	{
		ignores: ['*-page.js'],
	},
	{
		rules: {
			'no-await-in-loop': 2,
			'no-param-reassign': 0,
			'no-restricted-globals': [
				2,
				'history',
				'name',
				'origin',
				'parent',
				'Range',
				'Text',
			],
			'no-shadow': [
				2,
				{
					builtinGlobals: false,
				},
			],
			'no-unused-labels': 0,
			'jsdoc/require-jsdoc': 0,
			'jsdoc/require-param-description': 0,
			'@stylistic/operator-linebreak': 0,
		},
	},
	{
		files: ['**/*.json'],
		rules: {
			'no-irregular-whitespace': 0,
		},
	},
	{
		files: ['**/*.ts'],
		rules: {
			camelcase: [
				2,
				{
					allow: ['end_column'],
				},
			],
			'@typescript-eslint/class-methods-use-this': [
				2,
				{
					ignoreOverrideMethods: true,
					ignoreClassesThatImplementAnInterface: 'public-fields',
				},
			],
			'@typescript-eslint/no-shadow': [
				2,
				{
					builtinGlobals: false,
				},
			],
		},
	},
	{
		files: ['*.cjs'],
		languageOptions: {
			globals: globals.node,
		},
	},
	{
		files: ['src/*.ts'],
		rules: {
			'arrow-body-style': 0,
			'jsdoc/no-bad-blocks': 0,
		},
	},
	{
		files: ['mw/*.ts'],
		languageOptions: {
			globals: {
				...globals.jquery,
				mw: 'readonly',
				OO: 'readonly',
			},
		},
		rules: {
			'unicorn/prefer-await': 0,
		},
	},
	{
		files: ['mw/*.ts', 'bundle/*.ts'],
		rules: {
			'unicorn/no-top-level-side-effects': 0,
		},
	},
	{
		files: ['test/src/*.ts'],
		rules: {
			'unicorn/no-unnecessary-parameters': 0,
			'@typescript-eslint/strict-void-return': 0,
		},
	},
));

export default config;
