import { isExternalUrl } from './lib/validation';

console.log(isExternalUrl('http://[::ffff:127.0.0.1]/'));
console.log(isExternalUrl('http://[::ffff:7f00:1]/'));
console.log(isExternalUrl('http://[::ffff:10.0.0.1]/'));
