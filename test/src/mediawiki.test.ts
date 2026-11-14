import {describe, it} from '@bhsd/test-util/mocha';
import {FullMediaWiki, applyLabel, applyDisplayLabel} from '../../dist/mediawiki.js';
import {mwConfig, autocompletionTest, createDispatchableView} from './util.js';
import type {Completion, CompletionResult} from '@codemirror/autocomplete';

const mediawiki = new FullMediaWiki(mwConfig);

const completionTest = autocompletionTest(mediawiki.completionSource),
	apiTest = autocompletionTest(mediawiki.completionApi),
	mockTest = async (
		doc: string,
		result?: CompletionResult | null,
		apiResult?: CompletionResult | null,
	): Promise<void> => {
		await completionTest(doc, result);
		await apiTest(doc, apiResult);
	};

const applyFunctionTest = (applyFunction: Exclude<Completion['apply'], string | undefined>) => async (
	doc: string,
	cursor: number,
	from: number,
	label: string,
	changes: (number | [number, ...string[]])[],
	selection?: number | [number, number],
): Promise<void> => {
	const view = createDispatchableView(doc, [cursor], {
		changes,
		...selection !== undefined && {selection: [selection]},
	});
	applyFunction(view, {label}, from, cursor);
	return view.dispatched;
};

const applyTest = applyFunctionTest(applyLabel),
	applyDisplayLabelTest = applyFunctionTest(applyDisplayLabel);

const completion: Omit<CompletionResult, 'from'> = {
	options: [
		{label: 'a (article)', type: 'text'},
		{label: 'a (user)', displayLabel: 'Alice (user)', type: 'text'},
		{label: 'a (user)', type: 'redirect'},
		{label: 'a (disambiguation)', type: 'text', detail: '↳ Help:a'},
	],
	filter: false,
};

describe('autocompletion', () => {
	it('parser function/template name', async () => {
		await mockTest(
			'{{ full',
			{
				from: 3,
				options: [
					{label: 'fullurl', type: 'function'},
					{label: 'fullurle', type: 'function'},
					{label: 'FULLPAGENAME', type: 'constant'},
					{label: 'FULLPAGENAMEE', type: 'constant'},
				],
				validFor: /^[^|{}<>[\]#:]*$/u,
			},
			{
				from: 3,
				options: [{label: 'full', type: 'type'}],
				filter: false,
			},
		);
		await mockTest(
			'{{ #sw',
			{
				from: 3,
				options: [{label: '#switch', type: 'function'}],
				validFor: /^[^|{}<>[\]#:]*$/u,
			},
		);
		await mockTest(
			'{{ :a',
			null,
			{
				from: 4,
				...completion,
			},
		);
		await mockTest(
			'{{ help:a',
			null,
			{
				from: 8,
				options: [{label: 'a (help)', type: 'text'}],
				filter: false,
			},
		);
		await mockTest('{{ >');
	});
	it('page', async () => {
		await mockTest(
			'{{#ifexist: a',
			null,
			{
				from: 12,
				...completion,
			},
		);
		await mockTest(
			'{{filepath: a',
			null,
			{
				from: 12,
				options: [{label: 'a (file)', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'{{int: a',
			null,
			{
				from: 7,
				options: [{label: 'a (mediawiki)', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'{{raw: a',
			null,
			{
				from: 7,
				options: [{label: 'a', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'{{#widget: a',
			null,
			{
				from: 11,
				options: [{label: 'a (widget)', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'{{#invoke: a',
			null,
			{
				from: 11,
				options: [{label: 'a (module)', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'[[ a',
			null,
			{
				from: 3,
				...completion,
			},
		);
		await mockTest('[[ >');
		await mockTest(
			'<gallery> a',
			null,
			{
				from: 10,
				options: [{label: 'a', type: 'text'}],
				filter: false,
			},
		);
		await mockTest(
			'<templatestyles src="a',
			null,
			{
				from: 21,
				options: [{label: 'a', type: 'text'}],
				filter: false,
			},
		);
	});
	it('template parameter', async () => {
		const sections = [
			{name: 'Required', rank: 1},
			{name: 'Suggested', rank: 2},
			{name: 'Optional', rank: 3},
			{name: 'Deprecated', rank: 4},
		] as const;
		await mockTest(
			'{{template|',
			null,
			{
				from: 11,
				options: [
					{label: 'parameter without detail or info=', type: 'variable', section: sections[3]},
					{
						label: 'parameter with detail and info=',
						type: 'variable',
						detail: '2nd parameter',
						info: 'a required parameter',
						section: sections[0],
					},
					{
						label: 'argument with detail and info=',
						type: 'variable',
						detail: '2nd parameter',
						info: 'a required parameter',
						section: sections[0],
					},
					{
						label: 'parameter with info=',
						type: 'variable',
						info: 'a suggested parameter',
						section: sections[1],
					},
					{
						label: 'argument with info=',
						type: 'variable',
						info: 'a suggested parameter',
						section: sections[1],
					},
					{label: 'parameter with detail=', type: 'variable', detail: '4th parameter', section: sections[2]},
				],
				validFor: /^[^|{}=]*$/u,
			},
		);
		await mockTest(
			'{{template| a',
			null,
			{
				from: 12,
				options: [
					{
						label: 'argument with detail and info=',
						type: 'variable',
						detail: '2nd parameter',
						info: 'a required parameter',
						section: sections[0],
					},
					{
						label: 'argument with info=',
						type: 'variable',
						info: 'a suggested parameter',
						section: sections[1],
					},
				],
				validFor: /^[^|{}=]*$/u,
			},
		);
		await mockTest('{{template| p=');
	});
	it('tag attribute', async () => {
		await mockTest(
			'<meta i',
			{
				from: 6,
				options: [{label: 'itemprop', type: 'property'}],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			'<langconvert t',
			{
				from: 13,
				options: [{label: 'to', type: 'property'}],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			'<poem c',
			{
				from: 6,
				options: [
					{label: 'class', type: 'property'},
					{label: 'compact', type: 'property'},
				],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			'<time da',
			{
				from: 6,
				options: [
					{label: 'datatype', type: 'property'},
					{label: 'data-', type: 'variable', detail: '*'},
					{label: 'datetime', type: 'property'},
				],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			'<p x',
			{
				from: 3,
				options: [{label: 'xmlns:', type: 'namespace', detail: '*'}],
				validFor: /^[a-z]*$/iu,
			},
		);
	});
	it('table attribute', async () => {
		await mockTest(
			'{| b',
			{
				from: 3,
				options: [
					{label: 'bgcolor', type: 'property'},
					{label: 'border', type: 'property'},
				],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			`{|
|- v`,
			{
				from: 6,
				options: [{label: 'valign', type: 'property'}],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			`{|
! ro`,
			{
				from: 5,
				options: [
					{label: 'role', type: 'property'},
					{label: 'rowspan', type: 'property'},
				],
				validFor: /^[a-z]*$/iu,
			},
		);
		await mockTest(
			`{|
|+ ro`,
			{
				from: 6,
				options: [{label: 'role', type: 'property'}],
				validFor: /^[a-z]*$/iu,
			},
		);
	});
	it('behavior switch', async () => {
		await mockTest(
			'__nog',
			{
				from: 0,
				options: [
					{label: '__NOGALLERY__', type: 'constant'},
					{label: '__NOGLOBAL__', type: 'constant'},
				],
				validFor: /^[\p{L}\p{N}]*$/u,
			},
		);
	});
	it('closing tag', async () => {
		await mockTest(
			'<indicator><i></i',
			{
				from: 16,
				options: [
					{label: 'i', type: 'type', boost: 99, apply: 'i>'},
					{label: 'ins', type: 'type', apply: 'ins>'},
					{label: 'indicator', type: 'type', boost: 50, apply: 'indicator>'},
				],
				validFor: /^[a-z\d]*$/iu,
			},
		);
	});
	it('opening tag', async () => {
		await mockTest(
			'<im',
			{
				from: 1,
				options: [
					{label: 'imagemap', type: 'type'},
					{label: 'img', type: 'type'},
				],
				validFor: /^[a-z\d]*$/iu,
			},
		);
		await mockTest(
			'<imagemap><im',
			{
				from: 11,
				options: [{label: 'img', type: 'type'}],
				validFor: /^[a-z\d]*$/iu,
			},
		);
	});
	it('image parameter', async () => {
		await mockTest(
			'[[file:a|thumbn',
			{
				from: 9,
				options: [
					{label: 'thumbnail', type: 'keyword'},
					{label: 'thumbnail=', type: 'property', detail: '$1'},
				],
				validFor: /^[^|{}<>[\]$]*$/u,
			},
		);
	});
	it('URL protocol', async () => {
		await mockTest(
			'[gi',
			{
				from: 1,
				options: [{label: 'git://', type: 'namespace'}],
				validFor: /^[a-z:/]*$/iu,
			},
		);
	});
});

describe('apply link completion', () => {
	it('Lowercase', async () => {
		await applyTest('[[f|', 3, 2, 'Foo', [2, [1, 'Foo'], 1]);
	});
	it('pipe', async () => {
		await applyTest('[[F', 3, 2, 'Foo', [2, [1, 'Foo|Foo]]']], [6, 9]);
		await applyTest('[[F]]', 3, 2, 'Foo', [2, [1, 'Foo|Foo'], 2], [6, 9]);
	});
});

describe('apply page completion', () => {
	it('template', async () => {
		await applyDisplayLabelTest('{{f', 3, 2, 'Foo', [2, [1, 'Foo']], 5);
		await applyDisplayLabelTest('{{:f', 4, 3, 'Foo', [3, [1, 'Foo']], 6);
	});
	it('parser function', async () => {
		await applyDisplayLabelTest(
			'{{#ifexist: f',
			13,
			12,
			'Foo',
			[12, [1, 'Foo']],
			15,
		);
		await applyDisplayLabelTest(
			'{{filepath: f',
			13,
			12,
			'Foo',
			[12, [1, 'Foo']],
			15,
		);
		await applyDisplayLabelTest('{{int: f', 8, 7, 'Foo', [7, [1, 'Foo']], 10);
		await applyDisplayLabelTest('{{raw: f', 8, 7, 'Foo', [7, [1, 'Foo']], 10);
		await applyDisplayLabelTest(
			'{{#widget: f',
			12,
			11,
			'Foo',
			[11, [1, 'Foo']],
			14,
		);
		await applyDisplayLabelTest(
			'{{#invoke: f',
			12,
			11,
			'Foo',
			[11, [1, 'Foo']],
			14,
		);
	});
	it('gallery', async () => {
		await applyDisplayLabelTest('<gallery>f', 10, 9, 'Foo', [9, [1, 'Foo']], 12);
	});
});
