export type RestaurantKey = "SIUMEI" | "THAI" | "TWODISH";

export type MenuItem = {
  id: string;
  name: string;
  price: number;
  desc: string;
  /** 兩餸飯專用：RANDOM = 隨機兩餸，SPECIFIED = 指定兩餸（需備註） */
  mode?: "RANDOM" | "SPECIFIED";
  needsNote?: boolean;
};

export type Restaurant = {
  key: RestaurantKey;
  name: string;
  roman: string;
  image: string;
  blurb: string;
  hours: string;
  items: MenuItem[];
};

export const RESTAURANTS: Restaurant[] = [
  {
    key: "SIUMEI",
    name: "燒味飯",
    roman: "SIUMEI",
    image: "images/rest-siumei.jpg",
    blurb: "明爐掛爐・即斬即裝，油雞叉燒每日十點前落單最穩陣。",
    hours: "11:40 – 13:10 現場即買",
    items: [
      { id: "sm-cha-siu", name: "叉燒飯", price: 32, desc: "蜜汁叉燒・芥蘭・粒粒油飯" },
      { id: "sm-siu-yuk", name: "燒肉飯", price: 34, desc: "脆皮燒肉・時蔬・油飯" },
      { id: "sm-duck", name: "燒鴨飯", price: 36, desc: "炭燒鴨・梅子醬・油飯" },
      { id: "sm-chicken", name: "白切雞飯", price: 33, desc: "走地雞・薑蔥油・油飯" },
      { id: "sm-mix", name: "叉燒拼燒肉飯", price: 36, desc: "雙拼・脆皮＋蜜汁" },
      { id: "sm-yau-gai", name: "油雞飯", price: 32, desc: "豉油雞・蔥油・油飯" },
      { id: "sm-double", name: "燒味雙拼飯", price: 38, desc: "任意雙拼・例湯" },
    ],
  },
  {
    key: "THAI",
    name: "泰國嘢",
    roman: "THAI",
    image: "images/rest-thai.jpg",
    blurb: "巷仔泰式檔口，打拋豬同冬蔭功即叫即炒，辣度可走。",
    hours: "11:45 – 13:15 現場即買",
    items: [
      { id: "th-basil", name: "打拋豬飯", price: 34, desc: "豬肉碎・ basil・太陽蛋" },
      { id: "th-tomyum", name: "冬蔭功湯米", price: 36, desc: "酸辣蝦湯・金邊米線" },
      { id: "th-chicken", name: "泰式燒雞飯", price: 35, desc: "香茅雞腿・青木瓜絲" },
      { id: "th-green", name: "綠咖喱雞飯", price: 36, desc: "椰香綠咖喱・茄子・飯" },
      { id: "th-padthai", name: "泰式炒金邊粉", price: 36, desc: "蝦米・花生碎・羅望子" },
      { id: "th-massaman", name: "馬沙曼咖喱牛", price: 38, desc: "燜牛腩・薯仔・花生" },
      { id: "th-mango", name: "芒果糯米飯", price: 22, desc: "椰漿糯米・鮮芒果（甜品）" },
    ],
  },
  {
    key: "TWODISH",
    name: "兩餸飯",
    roman: "TWO DISH",
    image: "images/rest-twodish.jpg",
    blurb: "雙版本定價：$28 隨機兩餸交俾派送員執，$31 指定心水餸菜。",
    hours: "11:30 – 13:00 現場即買",
    items: [
      {
        id: "td-random",
        name: "兩餸飯・隨機兩餸",
        price: 28,
        desc: "派送員到場隨機選兩款餸菜，不可指定",
        mode: "RANDOM",
      },
      {
        id: "td-specified",
        name: "兩餸飯・指定兩餸",
        price: 31,
        desc: "+$3 解鎖指定餸菜，必須填寫備註",
        mode: "SPECIFIED",
        needsNote: true,
      },
      { id: "td-extra", name: "加餸（一款）", price: 6, desc: "現場加配一款餸菜" },
      { id: "td-rice", name: "加白飯", price: 2, desc: "白飯加底" },
    ],
  },
];

export const RESTAURANT_MAP: Record<RestaurantKey, Restaurant> = RESTAURANTS.reduce(
  (acc, r) => ({ ...acc, [r.key]: r }),
  {} as Record<RestaurantKey, Restaurant>
);

export function findItem(restaurant: RestaurantKey, itemId: string): MenuItem | undefined {
  return RESTAURANT_MAP[restaurant]?.items.find((i) => i.id === itemId);
}

export function money(n: number): string {
  return `$${n.toFixed(2)}`;
}
