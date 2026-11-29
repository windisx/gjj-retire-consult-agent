import type { Slots, SlotValue } from '../shared/types.ts';

const CITIES = [
  '石家庄', '乌鲁木齐', '呼和浩特', '哈尔滨', '长春', '沈阳', '西宁', '银川', '兰州', '太原',
  '济南', '郑州', '南京', '合肥', '武汉', '长沙', '南昌', '杭州', '福州', '贵阳', '昆明',
  '南宁', '海口', '拉萨', '西安', '北京', '上海', '天津', '重庆', '广州', '深圳', '苏州',
  '成都', '青岛', '大连', '宁波', '厦门', '无锡', '佛山', '东莞', '珠海', '温州', '常州',
  '南通', '烟台', '潍坊', '洛阳', '徐州', '唐山', '保定',
];

function detectCity(text: string): string | null {
  for (const city of CITIES) {
    if (text.includes(city)) return city;
  }
  return null;
}

function detectYesNo(text: string, noPattern: RegExp, yesPattern: RegExp): SlotValue {
  if (noPattern.test(text)) return 'no';
  if (yesPattern.test(text)) return 'yes';
  return 'unknown';
}

export function extractSlots(text: string, prev: Slots): Slots {
  const city = detectCity(text) ?? prev.city;
  const retired = merge(
    prev.retired,
    detectYesNo(
      text,
      /(还没|尚未|没有|未|不打算)[^。？?]{0,6}退休|在职|还没退|未退休/,
      /我[^。？?]{0,8}(退休|离休)|已(经)?(退休|离休)|退休了|离休了|办(了|完)退休|刚退休/,
    ),
  );
  const sealed = merge(
    prev.sealed,
    detectYesNo(text, /没(有)?封存|未封存/, /(账户|公积金)[^。？?]{0,6}封存|已封存|封存了/),
  );
  const outstandingLoan = merge(
    prev.outstandingLoan,
    detectYesNo(
      text,
      /没(有)?[^。？?]{0,6}贷款|无贷款|贷款[^。？?]{0,6}(结清|还完|还清)/,
      /(未结清|没还完|没还清|还有)[^。？?]{0,8}贷款|贷款[^。？?]{0,6}(未结清|没还完|没还清)/,
    ),
  );
  const frozen = merge(
    prev.frozen,
    detectYesNo(text, /没(有)?(被)?冻结|未冻结|无冻结/, /冻结/),
  );
  return { city, retired, sealed, outstandingLoan, frozen };
}

function merge(prev: SlotValue, next: SlotValue): SlotValue {
  return next === 'unknown' ? prev : next;
}

export function missingSlots(slots: Slots): (keyof Slots)[] {
  const keys: (keyof Slots)[] = ['city', 'retired', 'sealed', 'outstandingLoan', 'frozen'];
  return keys.filter((k) => (k === 'city' ? slots.city === null : slots[k] === 'unknown'));
}