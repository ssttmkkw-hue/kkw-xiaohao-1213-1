// 死信处理局 · The Dead Letter Office — prologue piece / object-theatre prototype.
// Speakers: n (narrator — same voice as Fog Harbor), boy, girl (child), self (a woman writing to her future self)
export const TITLE = { zh: '死信处理局', en: 'The Dead Letter Office' };

export const L = {
  i01: ['n', '凌晨一点，死信处理局只剩我一个人。台灯下面，是今晚的三封信。', 'One in the morning. I am the only one left in the Dead Letter Office. Under the desk lamp lie tonight’s three letters.'],
  i02: ['n', '规矩很简单：拆开，读完，替它找一个去处。退回，转寄，留存，或者销毁。', 'The rules are simple. Open it, read it, find it somewhere to go. Return, forward, keep, or destroy.'],
  i03: ['n', '我拿起第一封。', 'I pick up the first.'],

  // Letter 1 — the girl at the third-floor window
  a01: ['n', '信封上没有名字，只写着：幸福里三号，三楼，靠窗的那个女孩。邮戳是二十年前的。', 'There’s no name on the envelope. Only: Number Three, Xingfu Lane, third floor, the girl by the window. The postmark is twenty years old.'],
  a_l1: ['boy', '你好。我住在你对面，四号三楼。', 'Hello. I live across from you, Number Four, third floor.'],
  a_l2: ['boy', '每天早上七点，你都会给窗台上那盆茉莉浇水。浇完水，你会对着它说一句话。我听不见你说什么，可我每天都等着。', 'Every morning at seven you water the jasmine on your sill. When you’ve finished, you say something to it. I can never hear what, but I wait for it every day.'],
  a_l3: ['boy', '我想了很久，不知道该写什么。那就先写到这里吧。', 'I’ve thought for a long time and I don’t know what to write. So I’ll stop here, for now.'],
  a_hint: ['n', '信纸很薄。对着灯，也许能看见什么。', 'The paper is very thin. Held up to the lamp, it might show something.'],
  a_water: ['n', '灯光透过信纸，背面浮出一行铅笔写了又擦掉的字。', 'The lamplight shines through, and on the back a line rises up—written in pencil, then rubbed out.'],
  a_water2: ['boy', '如果你也看见了我，就把那盆茉莉，往左挪一点。', 'If you’ve seen me too, move the jasmine a little to the left.'],
  a_map: ['n', '我翻出城市地图。幸福里三号和四号，十年前就拆了。那里现在是一个小公园，中间有一棵很老的树。', 'I take out the city map. Numbers Three and Four, Xingfu Lane, were torn down ten years ago. Now there’s a small park there, with a very old tree in the middle.'],
  a_c1: ['n', '退回寄件人', 'Return to sender'],
  a_c2: ['n', '把它埋在公园那棵树下', 'Bury it under the tree in the park'],
  a_c3: ['n', '留存', 'Keep it'],
  a_r1: ['n', '我在信封上盖了退回。可寄件人的地址，也早就不存在了。它会再回到这张桌子上，像一个绕了很远的路、又回到原地的人。', 'I stamp it Return to Sender. But the sender’s address no longer exists either. It will come back to this desk again, like someone who walked a very long way only to arrive where they began.'],
  a_r2: ['n', '下班以后，我去了那个公园。我在老树底下挖了一个小坑，把信放进去。不知道为什么，我把它放在了树的左边一点。', 'After my shift I went to the park. I dug a small hole beneath the old tree and laid the letter in it. I don’t know why, but I placed it a little to the left.'],
  a_r3: ['n', '我把它放进了留存柜。也许有一天，一个曾经住在三楼的女人会来问：有没有一封，写给靠窗那个女孩的信。', 'I put it in the holding cabinet. Perhaps one day a woman who once lived on a third floor will come and ask: is there a letter here, for the girl by the window?'],

  // Letter 2 — to grandma in heaven
  b01: ['n', '第二封信的字歪歪扭扭，是用蜡笔写的。收件地址只有两个字：天上。', 'The second letter is in wobbly crayon. The address is a single word: Heaven.'],
  b_l1: ['girl', '外婆，你在天上好吗？', 'Grandma, are you all right up in heaven?'],
  b_l2: ['girl', '妈妈说天上很远，信要走很久。所以我写得早一点。', 'Mum says heaven is very far away and letters take a long time. So I’m writing early.'],
  b_l3: ['girl', '我会自己扎辫子了。你教我的那首歌，我还记得前两句。后面的，你能不能写信告诉我？', 'I can do my own plaits now. I still remember the first two lines of the song you taught me. Can you write and tell me the rest?'],
  b_hint: ['n', '回信地址写得很清楚。在这种信上，处理局有一个不成文的规矩：值夜班的人，可以替收件人回一封。', 'The return address is written very clearly. For letters like this, the office has an unwritten rule: whoever is on the night shift may write back, on the addressee’s behalf.'],
  b_c1: ['n', '替外婆回一封信', 'Write back as Grandma'],
  b_c2: ['n', '留存', 'Keep it'],
  b_c3: ['n', '退回', 'Return it'],
  b_r1: ['n', '我想了很久，写下几行字，盖上了处理局的邮戳。邮戳的地名一栏，我写的是：天上。', 'I thought for a long time, wrote a few lines, and stamped it with the office postmark. In the place-name box, I wrote: Heaven.'],
  b_r2: ['n', '我把它留了下来。有些信，不需要回信，只需要有人收到。', 'I kept it. Some letters don’t need an answer. They only need someone to receive them.'],
  b_r3: ['n', '我把它退了回去，在退信单上写：收件人已迁往很远的地方，信已代为阅读。', 'I sent it back, and on the slip I wrote: Addressee has moved very far away. Letter read on their behalf.'],

  // Letter 3 — to myself in ten years
  c01: ['n', '第三封信，寄件人和收件人是同一个名字。信封背面盖满了转寄章，一个叠着一个。', 'The third letter has the same name as sender and addressee. The back of the envelope is covered with forwarding stamps, one on top of another.'],
  c_l1: ['self', '十年后的我：你好。', 'Dear me, ten years from now: hello.'],
  c_l2: ['self', '你还住在河边那间小屋子里吗？还在画画吗？如果没有，也没关系。我只是想知道，你有没有在某一个早上，忽然很开心。', 'Do you still live in the little room by the river? Are you still painting? If not, that’s all right. I only want to know if, on some morning, you suddenly felt happy.'],
  c_hint: ['n', '这封信追着她，搬了三次家。顺着转寄章，在地图上找到她现在的地址。', 'The letter has followed her through three moves. Follow the forwarding stamps across the map to find where she lives now.'],
  c_found: ['n', '最后一个转寄章，落在城北的一条小巷里。那里有一家很小的画室。', 'The last forwarding stamp lands in a little lane in the north of the city. There’s a tiny painting studio there.'],
  c_c1: ['n', '转寄到画室', 'Forward it to the studio'],
  c_c2: ['n', '留存', 'Keep it'],
  c_r1: ['n', '我把新地址写在最上面，又盖了一个转寄章。这是第四个。我希望，这是最后一个。', 'I wrote the new address on top and added a forwarding stamp. The fourth. I hope it’s the last.'],
  c_r2: ['n', '我把它留了下来。也许十年后的她，还没有准备好读十年前的自己。', 'I kept it. Perhaps ten years on, she isn’t quite ready to read who she was.'],

  // Ending — the seventh return
  e01: ['n', '快天亮的时候，气动管道“咚”的一声，又送来一封信。', 'Just before dawn, the pneumatic tube gave a thump and delivered one more letter.'],
  e02: ['n', '是那封。雾港，灯塔路七号，沈知微收。第七次被退回来了。', 'It was that one. Fog Harbor, Number Seven, Lighthouse Road. For Shen Zhiwei. Returned for the seventh time.'],
  e03: ['n', '这一次，我没有把它放进任何一个柜子。', 'This time, I didn’t put it in any cabinet.'],
  log_head: ['n', '值班记录', 'Duty log'],
};

export const SPEAKERS = { n: { zh: '我', en: 'Me' }, boy: { zh: '四号三楼', en: 'No. 4, third floor' }, girl: { zh: '小女孩', en: 'A little girl' }, self: { zh: '十年前的她', en: 'Her, ten years ago' } };

export const UI = {
  begin: { zh: '开始值班', en: 'Begin the shift' },
  open: { zh: '拆开', en: 'Open' },
  lamp: { zh: '对着台灯', en: 'Hold to the lamp' },
  map: { zh: '查地图', en: 'Check the map' },
  reply: { zh: '在这里写下回信……', en: 'Write the reply here…' },
  send: { zh: '盖章寄出', en: 'Stamp and send' },
  traceHint: { zh: '按时间顺序，依次轻触信封上的转寄章', en: 'Tap the forwarding stamps in order of date' },
  next: { zh: '下一封', en: 'Next letter' },
  go: { zh: '坐末班渡船，去雾港', en: 'Take the last ferry to Fog Harbor' },
  back: { zh: '回到目录', en: 'Back to index' },
  logTitle: { zh: '值班记录', en: 'Duty log' },
  replyFrom: { zh: '——外婆', en: '— Grandma' },
};
