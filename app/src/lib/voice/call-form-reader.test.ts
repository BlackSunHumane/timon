/** What a spoken answer to a form means, in the words people use, and what is never guessed. */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import '../i18n-test-locales';
import { packageSources } from '../package-client-test-dom';
import { CALL_SOURCES } from './call-session.fixture';

type Question = { question: string; header?: string; headerKey?: string; multiSelect?: boolean; options?: Array<{ label: string; description?: string; labelKey?: string }> };
type Reading = { kind: string; choices?: number[]; add?: boolean; question?: number | null };
type Reader = {
  readAnswer(text: string, questions: Question[], index: number, words: unknown): Reading;
  readConfirmation(text: string, questions: Question[], words: unknown, changing?: boolean): Reading;
  needsScreen(questions: Question[], words: unknown, message?: string): boolean;
  triesToAnswer(text: string, questions: Question[], words: unknown): boolean;
};
let readAnswer: Reader['readAnswer'];
let readConfirmation: Reader['readConfirmation'];
let needsScreen: Reader['needsScreen'];
let triesToAnswer: Reader['triesToAnswer'];
let heardWords: (tags: string[]) => unknown;
let gist: (markdown: string) => string;
let words: unknown;
before(async () => {
  const all = await packageSources('call', CALL_SOURCES);
  ({ readAnswer, readConfirmation, needsScreen, triesToAnswer } = all['client/form-reader'] as Reader);
  ({ heardWords } = all['client/strings'] as { heardWords(tags: string[]): unknown });
  ({ gist } = all['client/form-dialogue'] as { gist(markdown: string): string });
  words = heardWords(['en']);
});

const ask = (...labels: string[]): Question => ({ question: 'Which one?', options: labels.map((label) => ({ label })) });
/** One line per reading: the choices from 1, or what else it is. */
function told(reading: Reading): string {
  if (reading.kind === 'pick') return `${reading.add ? '+' : ''}${reading.choices!.map((i) => i + 1).join(',')}`;
  if (reading.kind === 'change') return `change ${reading.question === null ? '?' : reading.question! + 1}`;
  return reading.kind;
}
/** Every sentence of the table, so that one run shows all that is misread. */
const reads = (question: Question, table: Record<string, string>, lexicon = words, questions = [question]) => {
  assert.deepEqual(Object.fromEntries(Object.keys(table).map((said) => [said, told(readAnswer(said, questions, 0, lexicon))])), table);
};

test('one choice: by its label, by its place, or in other words that name only it', () => {
  reads(ask('Merge into main (Recommended)', 'Wait for the review', 'Throw the branch away'), {
    'Merge into main.': '1',
    'the second one': '2',
    'Number 3, please': '3',
    'two': '2',
    'the last one': '3',
    'I would like to go with the review': '2',
    'merging it': '1',
    'the recommended one': '1',
    'No, the second.': '2',
    'um, throw it away': '3',
    'option 2': '2',
    'the 2nd': '2',
  });
});

test('what could be two answers, or none, is never guessed', () => {
  reads(ask('Merge into main', 'Merge into the release', 'Wait'), {
    'merge': 'unclear',
    'merge into main or the release': 'unclear',
    'not the first': 'unclear',
    'the fourth': 'unclear',
    'the first or the second': 'unclear',
    'both': 'unclear',
    'yes': 'unclear',
    'hmm': 'unclear',
    'the recommended one': 'unclear',
  });
  reads(ask('Keep 2 copies', 'Keep 1 copy'), { 'the second': '2', 'keep 2 copies': '1', '2': 'unclear' });
  reads(ask('Cancel the job', 'Keep it'), { cancel: 'unclear', 'cancel the job': '1' });
  reads(ask('Yes', 'No'), { 'yes please': '1', no: '2', 'No.': '2' });
  reads(ask('Do not merge', 'Merge'), { 'do not merge': '1', merge: '2' });
});

test('something else is a message for the agent; own words are said to be so', () => {
  reads(ask('Left', 'Right'), {
    'What is on the left side?': 'other',
    'Forget all that and look at the failing tests': 'other',
    'why do you ask': 'other',
    'Tell the agent to stop': 'other',
    'my answer is straight ahead': 'text',
    'none of them, take the tunnel': 'text',
    'something else': 'dictate',
    'say that again': 'repeat',
    'What are the choices?': 'repeat',
    'skip it': 'skip',
    'I don\'t know': 'skip',
    'never mind': 'cancel',
    next: 'next',
    'go back': 'back',
    'Right.': '2',
  });
});

test('several choices at once', () => {
  const question = { ...ask('Linux', 'macOS', 'Windows', 'Web'), multiSelect: true };
  reads(question, {
    'the first and the third': '1,3',
    'Linux and Windows': '1,3',
    '1, 2 and 4': '1,2,4',
    'the first two': '1,2',
    'all of them': '1,2,3,4',
    'Linux and the last one': '1,4',
    'and also the web': '+4',
    'one and three': '1,3',
    'the first and three': 'unclear',
    'Linux, not Windows': 'unclear',
    Windows: '3',
  });
});

test('a free answer is taken as said, a question back is not', () => {
  reads({ question: 'Which name?' }, {
    Indigo: 'text', 'Call it the second Indigo': 'text', skip: 'skip', repeat: 'repeat', 'Tell the agent to look at the logs': 'other',
    'What would you call it in my place?': 'other',
  });
});

test('before anything is sent: a yes alone sends, a change names its question', () => {
  const questions = [{ ...ask('Left', 'Right'), header: 'Road' }, { question: 'Which name?', header: 'Name' }, { question: 'Which day?' }];
  const table: Record<string, string> = {
    'yes': 'yes', 'Yes, send it.': 'yes', 'go ahead': 'yes', 'no': 'no', 'okay': 'unclear', 'yes but later': 'unclear',
    'Change the second one': 'change 2', 'no, change the name': 'change 2', 'change question 3': 'change 3', 'change the fifth': 'unclear',
    'change it': 'change ?', 'repeat': 'repeat', 'cancel': 'cancel', 'By the way, are the tests of yesterday green?': 'other',
  };
  assert.deepEqual(Object.fromEntries(Object.keys(table).map((said) => [said, told(readConfirmation(said, questions, words))])), table);
  assert.equal(told(readConfirmation('the second one', questions, words, true)), 'change 2');
  assert.equal(told(readConfirmation('the day', questions, words, true)), 'change 3');
  reads(questions[0]!, { 'change the second one': 'change 2', 'the second one': '2' }, words, questions);
});

test('the other languages of the person, and labels in another one', () => {
  reads(ask('Fusionner dans main (recommandé)', 'Attendre la relecture', 'Jeter la branche'), { // french-ok: what a French speaker is asked
    'la deuxième': '2', 'je prends la première, s\'il te plaît': '1', 'plutôt attendre la relecture': '2', // french-ok: spoken answers
    'celle que tu recommandes': '1', 'pas la première': 'unclear', 'répète': 'repeat', 'annule': 'cancel', // french-ok: spoken answers
    'ma réponse est de tout refaire': 'text', 'numéro trois': '3', 'the second one': '2', // french-ok: spoken answers
  }, heardWords(['fr-FR', 'en']));
  const several = { ...ask('Linux', 'macOS', 'Windows'), multiSelect: true };
  reads(several, { 'les deux premiers': '1,2', 'la première et la troisième': '1,3' }, heardWords(['fr'])); // french-ok: spoken answers
  reads(ask('Ja', 'Nein'), { oui: '1', non: '2' }, heardWords(['fr', 'de']));
  reads(ask('左へ行く', '右へ行く'), { '二番目でお願いします': '2', '右へ行くにします': '2', もう一度: 'repeat', 'スキップして': 'skip' }, heardWords(['ja']));
  reads(ask('合并到主分支', '等待审查'), { 第二个: '2', '我选等待审查': '2', 取消: 'cancel' }, heardWords(['zh-CN']));
  reads(ask('병합하기', '기다리기'), { '두 번째로 할게요': '2', '병합하기로 할게요': '1', '취소': 'cancel' }, heardWords(['ko-KR']));
  const sent: Record<string, string> = {};
  for (const [tag, second, yes] of [
    ['de', 'die zweite', 'ja, senden'], ['es', 'la segunda', 'sí, envíala'], ['it', 'la seconda', 'sì, invia'], ['nl', 'de tweede', 'ja, verstuur maar'],
    ['pl', 'druga', 'tak, wyślij'], ['pt-PT', 'a segunda', 'sim, pode enviar'], ['ja', '二つ目', 'はい、送信して'], ['ko', '두 번째', '네, 보내 주세요'], ['zh', '第二个', '是的，发送吧'],
  ] as const) {
    const mine = heardWords([tag]);
    reads(ask('Alpha', 'Bravo'), { [second]: '2' }, mine);
    sent[yes] = told(readConfirmation(yes, [ask('Alpha', 'Bravo')], mine));
  }
  assert.deepEqual(sent, Object.fromEntries(Object.keys(sent).map((yes) => [yes, 'yes'])));
});

test('a choice that cannot be undone is for the screen, in any language', () => {
  assert.equal(needsScreen([ask('Push to the repository', 'Wait')], words), true);
  assert.equal(needsScreen([ask('Left', 'Right'), ask('Supprimer la branche', 'La garder')], words), true);
  assert.equal(needsScreen([ask('删除分支', '保留')], words), true);
  assert.equal(needsScreen([{ question: 'Ready?', options: [{ label: 'Approve the plan', labelKey: 'askCard.planApprove' }] }], words), true);
  assert.equal(needsScreen([{ question: 'Which file should I delete later?', options: [{ label: 'notes.md' }, { label: 'draft.md' }] }], words), true);
  assert.equal(needsScreen([{ question: 'Which name?' }], words), false);
});

test('the go-ahead is looked for in the whole form, not in its choices alone', () => {
  const yesNo = ask('Yes', 'No').options;
  const kept = {
    question: needsScreen([{ question: 'Shall I push the branch to GitHub?', options: yesNo }], words),
    open: needsScreen([{ question: 'Shall I delete the production database?' }], words),
    header: needsScreen([{ question: 'Shall I go on?', header: 'Deployment', options: yesNo }], words),
    description: needsScreen([{ question: 'How do we finish?', options: [{ label: 'Option A', description: 'Push the branch to GitHub' }, { label: 'Option B' }] }], words),
    message: needsScreen([{ question: 'Shall I go on?', options: yesNo }], words, 'The branch is ready.\n\nNext I would be **deleting** the old one.'),
    neither: needsScreen([{ question: 'Shall I go on?', header: 'Tests', options: [{ label: 'Yes', description: 'Run the slow ones too' }, { label: 'No' }] }], words, 'The tests are quick.'),
  };
  assert.deepEqual(kept, { question: true, open: true, header: true, description: true, message: true, neither: false });
});

test('a verb is known however the question conjugates it, in every language', () => {
  const asked = [
    'Should it be pushed now?', 'Is it fine if I am removing the old folder?', 'Can this be sent to Dana?',
    'Je pousse la branche sur le dépôt public ?', 'Veux-tu que j\'envoie le message ?', 'Est-ce que je peux la supprimer ?', 'On déploie ce soir ?', // french-ok: questions of an agent
    'Darf ich den Branch löschen?', 'Soll die Seite veröffentlicht werden?', 'Wird die Mail abgeschickt?',
    '¿Borro la rama?', '¿Quieres que envíe el correo?', '¿Subo los cambios?',
    'Cancello il ramo?', 'Vuoi che pubblichi la pagina?', 'Lo invio adesso?',
    'Zal ik de branch verwijderen?', 'Mag het bericht verstuurd worden?', 'Wordt de pagina gepubliceerd?',
    'Czy mam usunąć gałąź?', 'Czy wysyłać wiadomość?', 'Wdrażamy dzisiaj?',
    'Apago a branch?', 'Quer que eu envie o e-mail?', 'Publico a página?',
    'ブランチを消していいですか？', 'mainにpushしていいですか？', 'メールを送りますか？',
    '브랜치를 지울까요?', '메일을 보낼까요?', '지금 배포할까요?',
    '要把分支删掉吗？', '现在推送吗？', '把邮件发给她吗？',
  ];
  assert.deepEqual(asked.filter((question) => !needsScreen([{ question }], words)), []);
  const plain = [
    'Which road do we take?', 'Is this field mandatory?', 'Which sentence reads better?', 'Which environment do the tests use?',
    'Quelle couleur pour le bouton ?', 'Cela permet de gagner du temps, on continue ?', 'Le dossier est sur quel poste ?', // french-ok: questions of an agent
    'Welche Farbe soll der Knopf haben?', '¿Qué color prefieres para el borrador?', 'Quale colore preferisci?', 'Welke kleur kies je?',
    'Jaki kolor wybierasz?', 'Qual cor você prefere?', 'どの色にしますか？', '어떤 색으로 할까요?', '选哪个颜色？',
  ];
  assert.deepEqual(plain.filter((question) => needsScreen([{ question }], words)), []);
});

test('a label said whole is that choice, whatever its words mean elsewhere', () => {
  reads(ask('Go ahead', 'Wait'), { 'Go ahead': '1', 'go ahead, please': '1', yes: '1', wait: '2', no: '2', 'No, wait.': '2', 'go ahead or wait': 'unclear' });
  reads(ask('Do it now', 'Skip the tests', 'Something else'), { 'do it now': '1', 'skip the tests': '2', 'Something else.': '3', skip: 'unclear' });
  reads(ask('Go ahead', 'Go ahead without the tests'), { 'go ahead': '1', 'go ahead without the tests': '2' });
  reads(ask('Left', 'Right'), { 'that\'s right': 'unclear', yes: 'unclear' });
  reads(ask('Stop: today', 'Stop: tomorrow'), { stop: 'unclear', 'the second': '2' });
  reads(ask('Vas-y', 'Attends'), { 'vas-y': '1', attends: '2' }, heardWords(['fr'])); // french-ok: spoken answers
});

test('what would answer a form kept for the screen, and what is a message past it', () => {
  const push = [{ question: 'Shall I push the branch?', options: ask('Yes', 'No').options }];
  const table: Record<string, boolean> = {
    yes: true, 'Yes, push it.': true, 'go ahead': true, no: true, 'the first one': true,
    'Look at the failing tests first': false, 'what is on that branch?': false, 'yes but first run all the slow tests again': false,
  };
  assert.deepEqual(Object.fromEntries(Object.keys(table).map((said) => [said, triesToAnswer(said, push, words)])), table);
  assert.equal(triesToAnswer('yes', [], words), true, 'the plan of a job has no question to read');
  assert.equal(triesToAnswer('the staging one', [{ question: 'Which database should I delete?' }], words), false);
});

test('a message is said as one short sentence', () => {
  assert.equal(gist('## Two roads\n\nThe **left** one is [shorter](https://a.example). The other one is safer.'), 'Two roads The left one is shorter.');
  assert.equal(gist(''), '');
  assert.ok(gist(`${'very '.repeat(100)}long`).length <= 201);
});
