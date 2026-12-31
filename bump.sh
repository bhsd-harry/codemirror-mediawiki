#!/usr/bin/env bash
if [[ $2 == 'npm' ]]
then
	npm publish --tag "${3-latest}"
	git restore dist/main.min.js
elif [[ $2 == 'gh' ]]
then
	gsed -n "/## $1/,/##/{/^## .*/d;/./,\$!d;p}" CHANGELOG.md > release-notes.md
	gh release create "$1" -F release-notes.md -t "v$1" --verify-tag --latest="${3-true}"
	rm release-notes.md
else
	for x in i18n/* package.json
	do
		gsed -i -E "s/\"version\": \".+\"/\"version\": \"$1\"/" "$x"
	done
	node --run lint && node --run build && node --run test && node --run test:math && node --run test:real
	if [[ $? -eq 0 ]]
	then
		git add -A
		git commit -m "chore: bump version to $1"
		git push
		git tag "$1"
		git push origin "$1"
	fi
fi
