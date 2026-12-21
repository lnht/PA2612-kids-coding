const start = 'parcel_start';
const deliveryActions = ['parcel_pick', 'parcel_move', 'parcel_deliver'];

export const levels = [
  {
    id: 'next-door', group: 'teach', title: '隔壁的包裹', stars: 1, start,
    boxes: 1, destination: 1, blocks: deliveryActions,
    story: '站长把今天的第一件包裹交给你。',
    goal: '在取件台拿一件包裹，送到右边第一格的签收台。',
    hint: '取件以后先走一格，到了签收台再放下。',
  },
  {
    id: 'far-desk', group: 'main', title: '走廊尽头的包裹', stars: 2, start,
    boxes: 1, destination: 3, blocks: [...deliveryActions, 'parcel_repeat'],
    story: '这次，收件人在走廊尽头等你。',
    goal: '把包裹送到右边第三格。试着用「重复」少放几个移动模块。',
    hint: '取件，重复三次「向右走一格」，到签收台再放下。',
  },
];
