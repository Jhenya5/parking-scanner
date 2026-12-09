// Address of the deployed Apps Script web app (ends with /exec); see apps-script/README.md.
// Not a secret: the service answers only to a correct apartment + phone pair (residents)
// or to the council access code.
export const ENDPOINT = 'https://script.google.com/macros/s/AKfycbw5ZIEZR7THFTK2uk-wCheEPajjxmqTP7WnCtaTokYqVBC8V-3mky0Nb_nY5KHuJfL2/exec';

// Switch to true once COUNCIL_CODE is set in the script properties and shared with the council.
// While false, the council app keeps reading the shared sheet link as before.
export const COUNCIL_VIA_SERVICE = false;
