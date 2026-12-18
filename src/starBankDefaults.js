// 星光银行默认方案（数据模块，便于将来整体替换）。
//
// 来源（只读参考，运行时不需要联网或读取外部文件）：
//   chestnutAdventure/server/config/tasks.json
//   chestnutAdventure/server/config/challenges.json
// 转换约定（见 docs/requirements/REQ-20261217-star-bank.md 4.2 / 5.7）：
//   - 任务保留原 id、名称与星光值；去掉盲盒、计时、暑期等机制字段，并补上说明文字；
//   - 成就保留原 id、名称、星级、目标、奖励、可重复；含第三方 IP 的名称只保留文字，
//     不引用任何素材；
//   - 原 `mode: 'auto'` 的连续天数成就改为 `type: 'streak'`（家长每天手动确认一次），
//     目标次数取原 `auto_days`（连续 3 天 / 连续 7 天）；
//   - 目标为 1 的普通成就为 `single`，目标大于 1 的普通成就为 `progress`；
//   - 默认不指定固定任务（fixedTaskIds 为空），每天从启用的任务池随机补齐 3 个。
//
// 默认方案不进入任何运行时会变的配置；starBank.js 会深拷贝这里的值。
// 之后若要替换成测试阶段确定的方案：修改本文件的 version（递增）与三个数组即可。

export const DEFAULTS_VERSION = 1

const tasks = [
  {
    id: 'chore_dishes', name: '收拾碗筷+擦桌子', reward: 5, enabled: true, order: 0,
    desc: '吃完饭把碗筷收进厨房，再用抹布把餐桌擦干净。'
  },
  {
    id: 'chore_toys', name: '整理自己的玩具', reward: 3, enabled: true, order: 1,
    desc: '玩完后把玩具放回自己的收纳处，让地面恢复整齐。'
  },
  {
    id: 'chore_laundry', name: '把脏衣服放进洗衣机', reward: 2, enabled: true, order: 2,
    desc: '把换下来的脏衣服放进洗衣机或脏衣篮，请家长帮忙开机。'
  },
  {
    id: 'chore_quilt', name: '叠好自己的小被子', reward: 3, enabled: true, order: 3,
    desc: '起床后把自己的小被子叠整齐，再把枕头摆好。'
  },
  {
    id: 'chore_water', name: '帮忙浇花', reward: 2, enabled: true, order: 4,
    desc: '给家里的花草浇浇水，看看它们有没有长新叶。'
  },
  {
    id: 'chore_sweep', name: '扫地（客厅）', reward: 3, enabled: true, order: 5,
    desc: '把客厅的地面扫干净，把垃圾倒进垃圾桶。'
  },
  {
    id: 'read_cn', name: '中文绘本讲书', reward: 5, enabled: true, order: 6,
    desc: '读一本中文绘本，再把故事讲给家人听。'
  },
  {
    id: 'read_en', name: '英文绘本讲书', reward: 5, enabled: true, order: 7,
    desc: '读一本英文绘本，试着用英文把故事讲给家人听。'
  },
  {
    id: 'read_story', name: '听一个睡前故事', reward: 3, enabled: true, order: 8,
    desc: '睡前认真听家人讲一个故事。'
  },
  {
    id: 'read_talk', name: '看图说话讲个故事', reward: 3, enabled: true, order: 9,
    desc: '看着图画，用自己的话讲一个完整的小故事。'
  },
  {
    id: 'study_tracing', name: '专注描红（5分钟）', reward: 5, enabled: true, order: 10,
    desc: '安静认真地描红 5 分钟。'
  },
  {
    id: 'study_numbers', name: '数字连线画', reward: 3, enabled: true, order: 11,
    desc: '按数字顺序连线，完成一幅数字画。'
  },
  {
    id: 'study_count', name: '认数字 1-20', reward: 2, enabled: true, order: 12,
    desc: '认一认、读一读 1 到 20 的数字。'
  },
  {
    id: 'study_poem', name: '背一首唐诗', reward: 3, enabled: true, order: 13,
    desc: '选一首唐诗，读熟后背给家人听。'
  },
  {
    id: 'self_socks', name: '自己穿好袜子/鞋子', reward: 2, enabled: true, order: 14,
    desc: '自己把袜子和鞋子穿好。'
  },
  {
    id: 'self_brush', name: '自己刷牙洗脸', reward: 2, enabled: true, order: 15,
    desc: '自己刷牙、洗脸，做个干净的小朋友。'
  },
  {
    id: 'self_eat', name: '自己吃饭不撒饭', reward: 2, enabled: true, order: 16,
    desc: '自己吃完饭，尽量不把饭菜撒到桌上。'
  },
  {
    id: 'self_coat', name: '自己穿外套', reward: 2, enabled: true, order: 17,
    desc: '出门前自己把外套穿好。'
  }
]

const achievements = [
  {
    id: 'challenge_ladder', name: '思维天梯积木全通关', stars: 3, target: 1, reward: 15,
    repeatable: false, enabled: true, order: 0, type: 'single',
    desc: '把思维天梯积木全部通关一次。'
  },
  {
    id: 'challenge_mario_maps', name: '马里奥赛车完成3张新地图', stars: 2, target: 3, reward: 10,
    repeatable: true, enabled: true, order: 1, type: 'progress',
    desc: '在《马里奥赛车》里完成 3 张新地图，每完成一张请家长确认一次。'
  },
  {
    id: 'challenge_mario_race', name: '马车大奖赛前5名', stars: 3, target: 1, reward: 10,
    repeatable: true, enabled: true, order: 2, type: 'single',
    desc: '在《马里奥赛车》大奖赛中进入前 5 名。'
  },
  {
    id: 'challenge_explore', name: '在塞尔达传说中打倒任一个怪物', stars: 3, target: 1, reward: 30,
    repeatable: false, enabled: true, order: 3, type: 'single',
    desc: '在《塞尔达传说》中打倒任意一个怪物。'
  },
  {
    id: 'challenge_3days', name: '连续3天完成所有日常任务', stars: 3, target: 3, reward: 10,
    repeatable: false, enabled: true, order: 4, type: 'streak',
    desc: '由家长每天手动确认一次，连续 3 天；中间漏掉一天，下次从第 1 天重新开始。'
  },
  {
    id: 'challenge_pool_mt0xrd3b', name: '连续7天完成所有日常任务', stars: 3, target: 7, reward: 10,
    repeatable: true, enabled: true, order: 5, type: 'streak',
    desc: '由家长每天手动确认一次，连续 7 天；中间漏掉一天，下次从第 1 天重新开始。可重复达成。'
  },
  {
    id: 'challenge_pool_mt13yhss', name: '重复', stars: 2, target: 3, reward: 5,
    repeatable: false, enabled: true, order: 6, type: 'progress',
    desc: '累计完成 3 次，每次都由家长确认。'
  }
]

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) deepFreeze(value[key])
    Object.freeze(value)
  }
  return value
}

// 单一默认方案入口：{ version, tasks, fixedTaskIds, achievements }。
// starBank.js 读取后复制，不会让运行时修改污染这里。
export const STAR_BANK_DEFAULTS = deepFreeze({
  version: DEFAULTS_VERSION,
  tasks,
  fixedTaskIds: [],
  achievements
})
