import { isExternalUrl } from './lib/validation';

console.log(isExternalUrl('http://0.0.0.0/'));
console.log(isExternalUrl('http://[::]/'));
console.log(isExternalUrl('http://[0:0:0:0:0:0:0:0]/'));
console.log(isExternalUrl('http://[0:0:0:0:0:ffff:127.0.0.1]/'));
