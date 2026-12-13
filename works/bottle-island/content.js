// 瓶中岛 · The Island in the Bottle — English-first audiobook + a world you hold in your hand.
// Speakers: n (narrator), nell (the keeper, who calls you "Moon"), boat (the boatman).
// Each line: [speaker, zh, en]. English mode shows tappable glossary words (GLOSS) and an optional Chinese line.
export const TITLE = { zh: '瓶中岛', en: 'The Island in the Bottle' };

export const L = {
  // ── the shop: pure audiobook, camera slowly pushes in ──
  s1: ['n', '港口街尽头有一家旧货店。最高的那层架子上，在一只坏掉的钟和一盒钥匙中间，放着一个玻璃瓶。', 'There is a junk shop at the end of Harbour Street. On its highest shelf, between a broken clock and a box of keys, there is a glass bottle.'],
  s2: ['n', '瓶子里有一座岛。它不比你的手掌大。岛上，还有人住着。', 'Inside the bottle there is an island. It is no bigger than your hand. And on the island, someone is still living.'],
  s3: ['n', '把它拿下来，慢慢转动。你转动瓶子，岛上的一天就跟着转动。', 'Pick it up. Turn it slowly. When you turn the bottle, the island’s day turns with it.'],

  // ── Nell meets you ──
  n1: ['nell', '早上好，月亮。我知道你在那儿。我能透过玻璃看见你的眼睛，大得像个月亮。', 'Good morning, Moon. I know you’re there. I can see your eye through the glass, as big as a moon.'],
  n2: ['nell', '我叫内尔，是这座灯塔的看守人。你愿意帮帮我吗？我的猫又不见了。', 'My name is Nell. I keep the lighthouse. Will you help me? My cat is missing again.'],
  n3: ['nell', '早上，他总是睡在暖和的地方。高高的，太阳最先照到的地方。', 'In the morning he always sleeps somewhere warm. Somewhere high, where the sun comes first.'],
  task1: ['n', '找到猫：早上，高处，暖和的地方。', 'Find the cat: in the morning, somewhere high and warm.'],

  // cat search feedback
  cat_wrong_time: ['nell', '现在可不是早上，月亮。他早挪窝了。', 'It isn’t morning now, Moon. He’ll have moved by now.'],
  cat_garden: ['nell', '花园里？不，那里太阴凉了。他喜欢高的地方。', 'The garden? No, it’s too cool down there. He likes to be up high.'],
  cat_found: ['nell', '在屋顶上！当然了，太阳最先照到的就是屋顶。谢谢你，月亮。', 'On the roof! Of course. The roof is where the sun comes first. Thank you, Moon.'],

  // ── task 2: the letter ──
  n4: ['nell', '还有一件事。今晚，摆渡人要来。我写了一封信给他。', 'One more thing. Tonight, the boatman is coming. I’ve written him a letter.'],
  n5: ['nell', '请在中午以前，把它放进红色的邮箱。邮箱在灯塔后面。', 'Please put it in the red mailbox before noon. The mailbox is behind the lighthouse.'],
  task2: ['n', '把信放进邮箱：在灯塔后面，中午以前。', 'Post the letter: behind the lighthouse, before noon.'],
  mail_ok: ['nell', '寄出去了。邮差会在中午来取。现在，只剩下等了。', 'It’s posted. The post comes at noon. Now there’s only the waiting.'],
  mail_late: ['nell', '哎呀，已经过了中午，今天的邮差已经走了。没关系，我当面告诉他吧。', 'Oh dear, it’s past noon. The post has already gone. Never mind. I’ll tell him myself.'],
  mail_dark: ['nell', '天还黑着呢，月亮。邮差要到早上才出门。', 'It’s still dark, Moon. The post doesn’t start until morning.'],
  mail_wrong: ['nell', '那不是邮箱，月亮。邮箱是红色的，在灯塔后面。', 'That’s not the mailbox, Moon. It’s red, and it’s behind the lighthouse.'],

  // ── task 3: the lamp ──
  n6: ['nell', '天黑以后，要点亮灯。他的船会从太阳落下的那边来。', 'When it gets dark, the lamp must be lit. His boat will come from where the sun goes down.'],
  task3: ['n', '天黑以后，点亮灯塔。', 'After dark, light the lighthouse.'],
  lamp_day: ['nell', '白天点灯？太阳会笑话我们的。等天黑吧。', 'Light it in the daytime? The sun would laugh at us. Wait until dark.'],
  lamp_lit: ['n', '灯亮了。一束光从瓶子里伸出去，扫过旧货店的天花板，又回到海面上。', 'The lamp is lit. A beam of light reaches out of the bottle, sweeps across the ceiling of the junk shop, and comes back to the sea.'],
  ship_come: ['n', '在西边，太阳落下的地方，一点小小的灯火，正朝着岛慢慢靠过来。', 'In the west, where the sun went down, a tiny light is slowly coming toward the island.'],

  // ── ambient object lines (tap anything) ──
  o_lighthouse: ['n', '灯塔有三道红色条纹。每一道，都是内尔亲手刷的。', 'The lighthouse has three red stripes. Nell painted every one of them herself.'],
  o_cottage: ['n', '小屋只有一个房间，一张床，一把椅子，和一个总是温着的茶壶。', 'The cottage has one room, one bed, one chair, and a teapot that is always warm.'],
  o_garden: ['n', '花园里种着土豆、薄荷，还有一株不肯开花的玫瑰。', 'In the garden there are potatoes, mint, and a rose that refuses to bloom.'],
  o_jetty: ['n', '码头很短。短到只够停一条船。', 'The jetty is short. Just long enough for one boat.'],
  o_rocks: ['n', '北边的礁石，是船最怕的东西。所以这里才需要一座灯塔。', 'The rocks in the north are what ships fear most. That is why there is a lighthouse here.'],
  o_tree: ['n', '这棵树比灯塔还老。内尔说，是它先来的。', 'This tree is older than the lighthouse. Nell says it was here first.'],
  o_nell: ['nell', '别那样盯着我看，月亮。我会害羞的。', 'Don’t stare at me like that, Moon. You’ll make me shy.'],
  o_sea: ['n', '这片海只有一个水桶那么多。可对于岛上的人来说，它就是全部的海。', 'This sea holds about as much water as a bucket. But for the people on the island, it is the whole sea.'],
  o_cat_other: ['nell', '他现在醒着呢，你看。早上找他才难。', 'He’s awake now, look. It’s in the morning he’s hard to find.'],

  // ── arrival and endings ──
  a1: ['n', '小船靠上了码头。摆渡人跳上岸，手里提着一盏灯。', 'The little boat comes alongside the jetty. The boatman steps ashore with a lantern in his hand.'],
  a_ok1: ['boat', '内尔，我收到你的信了。', 'Nell. I got your letter.'],
  a_ok2: ['boat', '你说，岛上的日子是跟着瓶子转的，外面的人转一下，这里就过一天。你说你一个人，转了太多天了。', 'You wrote that the days here turn with the bottle. Someone outside turns it, and a day goes by. You wrote that you’ve been turning alone for too many days.'],
  a_ok3: ['boat', '所以这一次，我不走了。', 'So this time, I’m not leaving.'],
  a_late1: ['nell', '信没寄到。所以我只好当面说了。', 'The letter didn’t reach you. So I’ll have to say it to your face.'],
  a_late2: ['nell', '留下来吧。就这一次，别走了。', 'Stay. Just this once, don’t go.'],
  a_late3: ['boat', '……你早该当面说的，内尔。', '…You should have said it to my face a long time ago, Nell.'],
  e1: ['n', '那天晚上，灯塔一直亮着。瓶子外面，有人在旧货店里站了很久，直到店主过来，说要关门了。', 'That night the lighthouse stayed lit. Outside the bottle, someone stood in the junk shop for a long time, until the shopkeeper came over and said it was closing time.'],
  e2: ['n', '店主说，这个瓶子是不卖的。不过，你明天还可以再来转一转它。', 'The shopkeeper says the bottle isn’t for sale. But you may come back tomorrow, and turn it again.'],

  // ── Nell's diary (the chronicle) — fragments assembled from what actually happened ──
  d_head: ['nell', '内尔的日记', 'Nell’s diary'],
  d_moon: ['nell', '今天早上，月亮又来了。', 'This morning, the Moon came again.'],
  d_cat1: ['nell', '我的猫不见了，月亮一下子就在屋顶上找到了他。', 'My cat was missing, and the Moon found him on the roof straight away.'],
  d_cat2: ['nell', '我的猫不见了。月亮找了好几个地方，最后在屋顶上找到了他。', 'My cat was missing. The Moon looked in a few places, and found him at last on the roof.'],
  d_mail_ok: ['nell', '中午以前，月亮帮我把信放进了邮箱。我在信里写了一些，我一直不敢说的话。', 'Before noon, the Moon helped me post my letter. In it I wrote some things I’ve never dared to say.'],
  d_mail_late: ['nell', '那封信，到底还是没赶上中午的邮差。', 'The letter missed the noon post after all.'],
  d_lamp: ['nell', '天黑以后，我们一起点亮了灯。', 'After dark, we lit the lamp together.'],
  d_ok: ['nell', '他读了信。他说他不走了。', 'He read the letter. He said he isn’t leaving.'],
  d_late: ['nell', '所以我当面跟他说了。原来当面说，也没有那么难。', 'So I told him to his face. It turns out saying it to someone’s face isn’t so hard.'],
  d_words: ['nell', '月亮今天学会了一些新词。也许明天，它会用这些词，跟我说说话。', 'The Moon learned some new words today. Perhaps tomorrow it will use them to talk to me.'],
  d_end: ['nell', '晚安，月亮。', 'Goodnight, Moon.'],
};

// Glossary for English mode: tap a word in a subtitle or an object in the world.
export const GLOSS = {
  bottle: ['瓶子', 'ˈbɒtl'], island: ['岛', 'ˈaɪlənd'], shelf: ['架子', 'ʃelf'], lighthouse: ['灯塔', 'ˈlaɪthaʊs'], cottage: ['小屋', 'ˈkɒtɪdʒ'],
  garden: ['花园', 'ˈɡɑːdn'], jetty: ['码头', 'ˈdʒeti'], rocks: ['礁石', 'rɒks'], tree: ['树', 'triː'], sea: ['海', 'siː'], roof: ['屋顶', 'ruːf'],
  mailbox: ['邮箱', 'ˈmeɪlbɒks'], letter: ['信', 'ˈletə'], lamp: ['灯', 'læmp'], cat: ['猫', 'kæt'], boat: ['船', 'bəʊt'], boatman: ['摆渡人', 'ˈbəʊtmən'],
  morning: ['早上', 'ˈmɔːnɪŋ'], noon: ['中午', 'nuːn'], dark: ['黑暗；天黑', 'dɑːk'], warm: ['暖和的', 'wɔːm'], high: ['高的', 'haɪ'],
  behind: ['在……后面', 'bɪˈhaɪnd'], before: ['在……以前', 'bɪˈfɔː'], west: ['西边', 'west'], lantern: ['提灯', 'ˈlæntən'], missing: ['不见了的', 'ˈmɪsɪŋ'],
  stripes: ['条纹', 'straɪps'], teapot: ['茶壶', 'ˈtiːpɒt'], moon: ['月亮', 'muːn'], shy: ['害羞的', 'ʃaɪ'], ashore: ['上岸', 'əˈʃɔː'], beam: ['光束', 'biːm'],
};
// objects in the world → word they teach
export const OBJ_WORD = { lighthouse: 'lighthouse', cottage: 'cottage', garden: 'garden', jetty: 'jetty', rocks: 'rocks', tree: 'tree', sea: 'sea',
  roof: 'roof', mailbox: 'mailbox', cat: 'cat', nell: 'moon', boat: 'boat', ship: 'boat' };

export const SPEAKERS = { n: { zh: '旁白', en: 'Narrator' }, nell: { zh: '内尔', en: 'Nell' }, boat: { zh: '摆渡人', en: 'The boatman' } };

export const UI = {
  begin: { zh: '开始聆听', en: 'Begin listening' },
  turn: { zh: '左右拖动，转动瓶子', en: 'Drag to turn the bottle' },
  words: { zh: '词罐', en: 'Word jar' },
  learn: { zh: '中英对照', en: 'Show Chinese' },
  diary: { zh: '内尔的日记', en: 'Nell’s diary' },
  listen: { zh: '听这一页', en: 'Listen to this page' },
  again: { zh: '明天再来转一转', en: 'Come back tomorrow' },
  back: { zh: '回到目录', en: 'Back to index' },
  am: { zh: '上午', en: 'a.m.' }, pm: { zh: '下午', en: 'p.m.' },
};
