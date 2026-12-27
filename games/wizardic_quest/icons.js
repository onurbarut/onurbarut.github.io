// icons.js: 12 x 12 pixel icons, written as rows of palette letters.
const PAL = { w: '#ffffff', y: '#ffd257', o: '#ff9a3c', r: '#ff4f6b', d: '#a01f4a', b: '#3a7bff', c: '#8fd9ff', v: '#a98aff', p: '#563a82', g: '#5fd08a', s: '#9aa5c0', k: '#444d67', n: '#7a4e4c' };
const ART = {
  twin: '............/.......oyy../......oywy../.....ooyyy../...oo..oo.../..o..o....../.......oyy../......oywy../.....ooyyy../...oo..oo.../..o..o....../............',
  pierce: '............/....kk....../....kk....../....kk..y.../....kk..yy../oooyyyyywyw./oooyyyyywyw./....kk..yy../....kk..y.../....kk....../....kk....../............',
  ember: '......o...../.....oo...../.....oo.o.../....ooo.oo../..o.oyoooo../..oooyyooo../.oooyyyyoo../.ooyywyyoo../.ooyywwyyo../..oyywwyo.../...oyyyoo.../............',
  frost: '.....c....../..c..c..c.../...c.c.c..../....ccc...../.c...w...c../..cccwccc.../.c...w...c../....ccc...../...c.c.c..../..c..c..c.../.....c....../............',
  chain: '............/......ccc.../.....ccc..../....cww...../...cwwccc.../..ccwwwwc.../....cwwc..../...cwwc...../..cwwc....../..cwc......./.cc........./............',
  haste: '..n......y../..nn...yy.../.nnnn.yy..../.nnnnyy...../.nnnnnn...../.nnnnnnn..../..nnnnnn..../..nnnnn...../...nnnn...../...vvvv...../..vvvvvv..../............',
  hex: '............/...pppppp.../..pvvvvvvp../.pvwvvvvvvp./.pvkkvvkkvp./.pvkkvvkkvp./..pvvkkvvp../...pvvvvp..../...pvpvpp.../...pvpvpp.../....pppp..../............',
  crit: '............/.....y....../.....yy...../....yyy...../.yyyywyyyyy./..yywwwyyy../...ywwwyy.../...yywyyy.../..yyy.yyyy../..yy....yy../.y........y./............',
  wisp: '............/..cc......../.cwwc....c../.cwwc...cwc./..cc.....c../.....kk...../....kvvk..../.....kk...../..c.....cc../.cwc...cwwc./..c....cwwc./........cc..',
  boots: '............/...nnn....../...nnn..ww../...nnn.www../...nnnwww.../...nnnnw..../...nnnn...../...nnnnnn.../..onnnnnnn../..onnnnnnn../..kkkkkkkk../............',
  weave: '............/.ss.kkkk.ss./.sssssssss../.ssswsssss../..sswsssss../..ssssssk.../..sswsssk.../...ssssk..../...ssssk..../....ssk...../.....k....../............',
  bloom: '............/..rrr..rrr../.rrrrrrrrrr./.rwwrrrrrrr./.rwrrrrrrrd./.rrrrrrrrrd./..rrrrrrrd../...rrrrrd.../....rrrd..../.....rd...../............/............',
  siphon: '.....g....../.....g....../....ggg...../....gwg...../...ggwgg..../..gggwggg.../..ggwwggg.../..ggwgggg.../..ggggggg.../...ggggg..../....ggg...../............',
  echo: '....cccc..../..cc....cc../.c........c./.c..bbbb..c./c..b....b..c/c..b.ww.b..c/c..b.ww.b..c/c..b....b..c/.c..bbbb..c./.c........c./..cc....cc../....cccc....',
  phase: '............/.........bb./........bwb./...c...bwwb./......bwwwb./.c..cbwwwwb./...cbwwwwwb./.c.c.bwwwb../......bwwb.../...c..bwb..../......bb..../............',
  potion: '............/....nnnn..../.....ss...../.....ss...../....swws..../...srrrrs.../..srrwrrrs../..srwrrrrs../..srrrrrds../..srrrrdds../...ssssss.../............',
  robes: '............/....pppp..../..ppvyyvpp../.ppvvyyvvpp./.pp.vyyv.pp./.pp.vyyv.pp./....vyyv..../...vvyyvv.../...vvyyvv.../..vvvyyvvv../..yyyyyyyy../............',
  staff: '............/.......yy.../......ywwy../......yoyy../.....nnyyn../.....n..n.../.....nnn..../.....nn...../....nn....../...nn......./..nn......../............',
  scribe: '............/..nnnnnnn.../.nyyyyyyyn../.nyppyyyyn../.nyyyyppyn../.nyypyyyyn../.nyyyppyyn../.nyppyyyyn../.nyyyyyyyn../..nnnnnnn.../............/............',
  wildfire: '..o......o../..oo..y.oo../.ooo.oo.ooo./.oyooyyooyo./.oyyyyyyyyo./ooywwyywwyoo/oyywwwwwwyyo/oyywwyywwyyo/.oyyyyyyyyo./.ooyoyyoyoo./...o.oo.o.../............',
  shatter: '......c...../..c..c..c.../...c.w.c..../c...www....c/.cc.wcw..cc./...wwcwww.../..cwcccwwc../...wwwcww.../.cc..wcw.cc./c....ww....c/...c.w.c..../..c..c..c...',
  starfall: '..........y./........yyy./.......yywy./......oyyy../.....o.oy.../....o.o...../..yyo......./.yywyy....../.ywwwy....../.yywyy....../..yyy......./............',
  bloodmoon: '............/....rrrr..../..rrrrrr..../.rrrrd....../.rrrd......./rrrr......y./rrrr......../.rrrd......./.rrrrd....r./..rrrrrrrr../....rrrr..../............',
  sentinels: '............/.cc......cc./cwwc....cwwc/cwwc....cwwc/.cc..kk..cc./...ckvvkc.../....kvvk..../.....kk...../.....c....../....cwc...../.....c....../............',
  timeslip: '..yyyyyyyy../...c....c.../...cc..cc.../....cwwc..../.....cc...../.....cc...../....c..c..../...c.ww.c.../...cwwwwc.../..yyyyyyyy../............/............',
  dust: '............/.....w....../.....y....../....yyy...../..yyywyyy.../wyyywwwyyyw./..yyywyyy.../....yyy...../.....y...c../.....w..ccc./.........c../............',
  gold: '............/....oooo..../..ooyyyyoo../..oyywwyyo../.oyywyyyyyo./.oyywyyoyyo./.oyywyyoyyo./.oyyyyyoyyo./..oyyooyyo../..ooyyyyoo../....oooo..../............',
  essence: '............/.....pp...../....pvvp..../...pvwwvp.../..pvwwvvvp../..pvwvvvvp../..pvvvvvvp../..pvvvvvpp../...pvvvpp.../....pvpp..../.....pp...../............',
};
export function icon(name, title = '') {
  const c = document.createElement('canvas'); c.width = c.height = 12; c.className = 'icon';
  if (title) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', title); } else c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  (ART[name] || '').split('/').forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
export const ART_NAMES = Object.keys(ART);
