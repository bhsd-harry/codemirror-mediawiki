import {reDoS} from '@bhsd/code-standard';
import config from './eslint.config.js';

export default [
	...config.filter(({plugins}) => !plugins?.redos),
	...reDoS,
];
