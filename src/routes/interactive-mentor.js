// Interactive voice mentoring engine. The browser supplies a speech transcript;
// pronunciation/acoustic scores are intentionally not inferred from text.
import {callClaude,hasClaude} from '../../lib/claude.js';
import {json,readJson} from '../util.js';
import {requireUser} from '../auth.js';

const SCENARIOS={
 interview:{title:'Job interview',question:'Tell me about a difficult problem you solved and how you measured the outcome.'},
 customer:{title:'Difficult customer',question:'A customer is unhappy with a delay. How would you respond and set realistic expectations?'},
 leadership:{title:'Leadership',question:'An excellent colleague repeatedly receives complaints about their attitude. What would you do?'},
 presentation:{title:'Presentation Q&A',question:'What is the main message of your presentation, and why should your audience care?'},
 everyday:{title:'Everyday conversation',question:'Tell me about something that happened today and why it mattered.'}
};
const safe=(x,n=3000)=>String(x||'').slice(0,n);
function extract(s){const m=s.match(/\{[\s\S]*\}/);if(!m)throw Error('Invalid AI response');return JSON.parse(m[0]);}
export default async function interactiveMentor(request,env){
 if(request.method==='GET')return json({scenarios:SCENARIOS});
 if(request.method!=='POST')return json({error:'Use GET or POST.'},405);
 const auth=await requireUser(request,env);if(auth.error)return auth.error;
 const b=await readJson(request);
 const scenario=SCENARIOS[b?.scenario] ? b.scenario : 'interview';
 const history=Array.isArray(b?.history)?b.history.slice(-5).map(x=>({question:safe(x.question,400),answer:safe(x.answer,1500)})):[];
 const answer=safe(b?.transcript,4000).trim();
 const question=safe(b?.question,500).trim()||SCENARIOS[scenario].question;
 if(!answer)return json({scenario,question,stage:'question',note:'Record your answer, then submit its transcript.'});
 if(answer.length<8)return json({error:'Please provide a longer spoken answer.'},400);
 if(!hasClaude(env))return json({error:'AI coaching is temporarily unavailable.'},503);
 const language=/^(ko|en|ja|es|fr|de)(-|$)/.test(b?.feedbackLanguage||'')?b.feedbackLanguage:'ko';
 const system=`You are a supportive but rigorous interactive speech mentor. Evaluate only evidence in the provided transcript, never infer accent, pronunciation, intonation, confidence, listening ability or CEFR certification from text. The scenario is ${SCENARIOS[scenario].title}. Return ONLY a valid JSON object with keys: strengths (array of 1-3 concise strings), improvements (array of 1-3 concrete strings), correctedAnswer (natural concise answer in the learner's spoken language preserving their intent, not inventing accomplishments), scores (object with relevance, clarity, grammar, structure as integers 1-10), nextQuestion (one realistic follow-up or objection based on their answer), rationale (one concise sentence), limitations (string). Explain feedback in language ${language}. Ask nextQuestion in the learner's spoken language. Do not automatically praise weak responses. No numerical pronunciation score. For high-stakes scenarios, do not fabricate policies or promises.`;
 try{
  const output=await callClaude(env,{system,content:[{type:'text',text:JSON.stringify({scenario,question,answer,history})}],maxTokens:1100});
  const data=extract(output);
  if(!Array.isArray(data.strengths)||!Array.isArray(data.improvements)||typeof data.nextQuestion!=='string'||typeof data.correctedAnswer!=='string')throw Error('Incomplete AI response');
  return json({scenario,question,transcript:answer,feedback:data,stage:'feedback',nextQuestion:data.nextQuestion,privacy:'No audio is sent to this endpoint; transcript and recent turns are sent to the configured AI provider for this request. This endpoint does not persist them.'});
 }catch(e){console.error('interactive_mentor_failed',e?.message?.slice(0,80));return json({error:'Unable to evaluate this answer right now.'},502);}
}
