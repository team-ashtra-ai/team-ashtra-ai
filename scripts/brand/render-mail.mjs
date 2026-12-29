// Offline review only. Read data from stdin, with no shell interpolation,
// credentials or delivery capability. Keep printed documents in Python.
import {readFileSync} from 'node:fs';
import {brandedHtml} from '../../supabase/functions/send-approved-email/template.mjs';
import {catalogue} from '../../supabase/functions/send-approved-email/catalogue.mjs';
const {id,subject,text,school,locale,facts}=JSON.parse(readFileSync(0,'utf8'));
const record=catalogue.get(id);
if(!record)throw Error('Unknown letter');
process.stdout.write(brandedHtml(subject,text,{school,locale,facts,family:record.family}));
