export interface Milestone {
  id: string;
  label: string;
  project: string;
  title: string;
  description: string;
  growth: string;
  evidence: {
    image: string;
    width: number;
    height: number;
    caption: string;
  } | {
    quote: string;
    version: string;
    commit: string;
    caption: string;
  };
  date?: string;
  link?: { url: string; label: string };
}

export interface GrowthStory {
  slug: string;
  name: string;
  intro: string;
  overview: string;
  mapTitle: string;
  cover: string;
  coverAlt: string;
  milestones: Milestone[];
}

const assets = '/home-v2/img';

export const growthStories: GrowthStory[] = [
  {
    slug: 'lucas',
    name: 'Lucas',
    intro: '从一款 30 关的滑雪游戏，到一版更好跟的路线教程。',
    overview: 'Lucas 喜欢滑雪。12 岁时，他做出了 3D 滑雪游戏 RidgeLine。他也在另一个滑雪项目 SlopeHop 里修改了路线规划教程。沿着雪道，看看这些项目留下的成长记录。',
    mapTitle: '雪道地图',
    cover: `${assets}/ridgeline.jpg`,
    coverAlt: 'RidgeLine 游戏实机画面，橙衣滑雪者面对雪山和雪屋',
    milestones: [
      {
        id: 'character',
        label: '制作角色',
        project: 'RidgeLine',
        title: '给滑雪者绑上骨骼',
        description: '在 Aholo Lux3D 里，橙色滑雪服的角色身上已经标出了骨骼关节。',
        growth: '把角色做成可以进一步制作动作的 3D 模型。',
        evidence: {
          image: `${assets}/skier.jpg`,
          width: 1200,
          height: 697,
          caption: 'Aholo Lux3D 里的角色骨骼绑定界面',
        },
      },
      {
        id: 'launch',
        label: '游戏上线',
        project: 'RidgeLine',
        title: '把 30 关的滑雪游戏上线',
        description: '在实机画面里，玩家从「寻找雪屋」开始滑行。RidgeLine 有 30 个关卡，能直接在浏览器里打开。',
        growth: '把角色、场景和关卡整合成别人也能玩的作品。',
        evidence: {
          image: `${assets}/ridgeline.jpg`,
          width: 1500,
          height: 942,
          caption: 'RidgeLine 第 1 关「寻找雪屋」实机画面',
        },
        link: { url: 'https://ridgeline.scriptlabs.ca', label: '试玩 RidgeLine' },
      },
      {
        id: 'submission',
        label: '提交参赛',
        project: 'RidgeLine',
        date: '11 月 17 日',
        title: '带着作品去参加黑客松',
        description: 'Lucas 把 RidgeLine 提交到 Aholo 黑客松的游戏应用赛道。提交页面上有演示视频、项目报告和源代码。',
        growth: '把完成的项目整理成别人能试玩、阅读和评审的材料。',
        evidence: {
          image: `${assets}/hackathon.jpg`,
          width: 1200,
          height: 641,
          caption: 'Aholo 黑客松提交记录，状态为 Submitted',
        },
      },
      {
        id: 'tutorial',
        label: '教程改版',
        project: 'SlopeHop',
        title: '修好会提前跳步的教程',
        description: 'SlopeHop 的路线规划教程在路线还没生成时就进入了下一步。Lucas 用 Codex 更新了教程，让它等路线生成后再进入预览，并发布了第 66 版。',
        growth: '发现用户可能跟不上的步骤，修改体验后再发布一版。',
        evidence: {
          quote: 'pls push and commit the new tutorial',
          version: 'v66',
          commit: '0ce58e7',
          caption: '摘自 Lucas 的 Codex 对话与发布记录',
        },
        link: { url: 'https://slopehop.scriptlabs.ca', label: '打开 SlopeHop' },
      },
    ],
  },
];
