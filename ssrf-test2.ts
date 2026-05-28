import { isExternalUrl } from './lib/validation';

console.log('127.0.0.1:', isExternalUrl('http://[::ffff:127.0.0.1]'));
console.log('10.0.0.1:', isExternalUrl('http://[::ffff:10.0.0.1]'));
console.log('172.16.0.1:', isExternalUrl('http://[::ffff:172.16.0.1]'));
console.log('192.168.1.1:', isExternalUrl('http://[::ffff:192.168.1.1]'));
console.log('169.254.1.1:', isExternalUrl('http://[::ffff:169.254.1.1]'));
