/* =========================================================================
   lexicon.js — 档案系统的「语言」（界面文字，全部英文）
   这是作品的核心可编辑部分：同一种运动，如何从测量语言滑向情绪语言。
   每个运动类别有：
     phys  —— 物理描述（阶段 II DESCRIBE）
     verb  —— 拟人化描述（阶段 III INTERPRET）
     emo   —— 情绪名词（阶段 IV PROJECT）
   数组中的条目会按追踪点随机但稳定地选用；{nb} 会替换为邻近追踪点编号。
   ========================================================================= */
window.LEXICON = {
  categories: {
    still: {
      phys: 'near-zero displacement',
      verb: ['as if waiting', 'as if holding its breath', 'as if enduring something'],
      emo: ['RESTRAINT', 'WAITING', 'NUMBNESS'],
    },
    tremble: {
      phys: 'high-frequency micro-oscillation',
      verb: ['as if trembling', 'as if unable to settle', 'as if shivering'],
      emo: ['UNEASE', 'TENSION', 'FEAR'],
    },
    sway: {
      phys: 'periodic reciprocal sway',
      verb: ['as if hesitating', 'as if undecided', 'as if pacing back and forth'],
      emo: ['HESITATION', 'AMBIVALENCE', 'IRRESOLUTION'],
    },
    droop: {
      phys: 'sustained downward drift',
      verb: ['as if sinking', 'as if it can no longer hold itself up', 'as if giving up'],
      emo: ['FATIGUE', 'SORROW', 'RESIGNATION'],
    },
    reach: {
      phys: 'sustained upward drift',
      verb: ['as if reaching toward something', 'as if straining for light', 'as if wanting to leave'],
      emo: ['LONGING', 'ANTICIPATION', 'YEARNING'],
    },
    startle: {
      phys: 'abrupt acceleration',
      verb: ['as if startled', 'as if something touched it', 'as if turning sharply'],
      emo: ['ALARM', 'VIGILANCE', 'FRIGHT'],
    },
    respond: {
      phys: 'synchronous with neighbour',
      verb: ['as if answering {nb}', 'as if agreeing with {nb}', 'as if leaning toward {nb}'],
      emo: ['INTIMACY', 'ATTACHMENT', 'EMPATHY'],
    },
  },

  /* 阶段名称：投射系数 P 从 0 到 1 依次经过 */
  phases: ['MEASURE', 'DESCRIBE', 'INTERPRET', 'PROJECT'],

  /* 阶段 IV 的情绪句式；{id} {emo} 会被替换（emo 为小写） */
  emoSentences: ['{id} appears to feel {emo}.', '{id} is in a state of {emo}.', '{id}: {emo}.', '{id} — {emo}, confirmed.'],

  /* 记录员注 / 问题 —— 档案系统对自身的怀疑，阶段 III 之后逐渐出现 */
  meta: [
    "Recorder's note: the above cannot be derived from displacement data alone.",
    "Recorder's note: the specimen has not changed. The language describing it has.",
    "Recorder's note: “hesitation” requires a subject capable of hesitating.",
    'Q: Is the emotion located in the specimen, or in this sentence?',
    "Recorder's note: confidence rises with viewing time, not with data.",
    'Q: If no one were watching, would this motion still be “trembling”?',
    "Recorder's note: wind speed was not recorded.",
    'Q: Who is waiting?',
    "Recorder's note: playback was slowed in order to “see clearly”.",
    "Q: Does the afterimage keep the plant's past, or the viewer's memory?",
  ],
  absentNote: 'No observer present. Affect: none.',
  gazeNote: "Recorder's note: the annotation of {id} was co-produced by observer gaze ({s} s).",
  relabelNote: "Recorder's note: {id} was previously labelled “{old}”. Its speed differs from then by {pct}%.",

  /* 开场文字（标题取自 config.js 的 CONFIG.title） */
  intro: [
    '植物情绪百科全书 · Observation Record',
    '',
    'This system records the motion of plant specimens objectively.',
    'All annotations are generated automatically from motion data.*',
  ],
  introFoot: '* see audit',
};
