import copy from './copy.json' with { type: 'json' };

const stories = [
  [
    'pillar',
    'The Himalayan beekeepers',
    'Our wax comes from hives in the Himalayas. We work with beekeepers who care for their bees, and buy the wax they gather after the honey harvest.',
  ],
  [
    'jar',
    'How the candles are made',
    'We melt the wax gently, filter it through cloth and pour it by hand. Each candle cools slowly, is trimmed and wrapped, and is ready to light.',
  ],
  [
    'taper',
    'What we stand for',
    'We let the natural colour of the wax show through. Look closely for details inspired by the garden, from a curling leaf to a ring of sunflower petals.',
  ],
];

const why = [
  ['Burns clean', 'A bright, steady flame with very little smoke or soot.'],
  ['Burns longer', 'Dense natural wax melts slowly, so one candle lasts many evenings.'],
  ['Smells of honey', 'No added fragrance. The soft honey aroma comes from the wax itself.'],
  ['From Himalayan hives', 'Wax gathered by beekeepers in the hills, filtered and poured by hand.'],
];

export const policyPaths = ['shipping-policy', 'refund-policy', 'privacy-policy', 'terms'];
const line = (label, value, max = 120) => ({ label, value, max });
const paragraph = (label, value, max = 1200) => ({ label, value, max, multiline: true });
const photo = (label, name) => ({ label, value: '/images/studio/' + name + '.webp', image: true });
const storyPhotos = ['pillars', 'jar', 'spiral'];

// The same field definitions drive the editor, the public defaults and server validation.
export const pages = {
  home: {
    title: 'Home',
    fields: {
      label: line('Small heading', 'Pure Himalayan beeswax', 60),
      heading: line('Main heading', 'Candlelight from the Himalayan hive', 90),
      intro: paragraph(
        'Introduction',
        'Pure beeswax candles, hand-poured in small batches. They burn clean and long, with a soft scent of natural honey.',
        350,
      ),
      badge: line('Photo badge', 'Hand-poured in small batches', 32),
      hero: photo('Main photo', 'pillars'),
      inset: photo('Small photo', 'spiral'),
      whyTitle: line('Why beeswax heading', 'Nature’s own candle wax'),
      whyText: paragraph(
        'Why beeswax introduction',
        'Bees make the wax. We melt it, filter it and pour it by hand.',
        350,
      ),
      ...Object.fromEntries(
        why.flatMap(([title, body], i) => [
          ['benefit' + i, line('Benefit ' + (i + 1), title)],
          ['detail' + i, paragraph('Description ' + (i + 1), body, 300)],
        ]),
      ),
      story: paragraph(
        'Story summary',
        'Every Madhu-Bee candle starts as wax from Himalayan hives. We pour each one by hand, in small batches.',
        500,
      ),
      storyPhoto: photo('Story photo', 'jar'),
    },
  },
  about: {
    title: 'Our story',
    fields: {
      heading: line('Story heading', 'Madhu means honey'),
      intro: paragraph(
        'Introduction',
        'We started Madhu-Bee to bring the warm light of beeswax into Indian homes. Our candles take their shapes from the flowers and winding stems we see around us.',
      ),
      hero: photo('Cover photo', 'collection'),
      ...Object.fromEntries(
        stories.flatMap(([, title, body], i) => [
          ['title' + i, line('Section ' + (i + 1) + ' heading', title)],
          ['body' + i, paragraph('Section ' + (i + 1) + ' text', body, 3000)],
          ['image' + i, photo('Section ' + (i + 1) + ' photo', storyPhotos[i])],
        ]),
      ),
      closing: line('Closing heading', 'Light one, and you’ll see the difference'),
    },
  },
  'candle-care': {
    title: 'Candle care',
    fields: {
      heading: line('Main heading', 'A little care, a lot more light'),
      intro: paragraph(
        'Introduction',
        'Beeswax rewards a few good habits. Follow these and your candles will burn longer, cleaner and more evenly.',
      ),
      hero: photo('Cover photo', 'pillars'),
      ...Object.fromEntries(
        copy.tips.flatMap((t) => [
          ['title' + t.n, line('Tip ' + t.n, t.title)],
          ['text' + t.n, paragraph('Instructions ' + t.n, t.text)],
        ]),
      ),
    },
  },
  contact: {
    title: 'Contact',
    fields: {
      heading: line('Main heading', 'We’d love to hear from you'),
      intro: paragraph(
        'Introduction',
        'Questions about an order, a gift or our candles? Write to us and we’ll reply within a business day.',
        350,
      ),
    },
  },
  faq: {
    title: 'FAQ',
    fields: {
      heading: line('Main heading', 'Questions, answered'),
      ...Object.fromEntries(
        copy.faq.flatMap((g) =>
          g.qs.flatMap((x, i) => [
            [g.id + 'q' + i, line(g.g + ' · Question ' + (i + 1), x.q, 180)],
            ...(x.q === 'How long does delivery take?'
              ? []
              : [[g.id + 'a' + i, paragraph('Answer', x.a, 2000)]]),
          ]),
        ),
      ),
    },
  },
};
export const policyNames = Object.keys(copy.policies);
policyNames.forEach((title, i) => {
  const sections = copy.policies[title];
  const fields = {};
  for (const s of sections) {
    if (['Dispatch time', 'Delivery time', 'Grievance officer'].includes(s.h)) continue;
    fields[s.id] = paragraph(s.h, s.p, 4000);
    s.list.forEach((value, j) => {
      fields[s.id + 'item' + j] = line('Bullet ' + (j + 1), value, 300);
    });
  }
  pages[policyPaths[i]] = { title, fields };
});
export function defaults(page) {
  return Object.fromEntries(
    Object.entries(pages[page].fields).map(([key, field]) => [key, field.value]),
  );
}
export { copy };
