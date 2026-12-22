// The words for money, villages, news and where people go; part of ui/strings.js (T), which is what everyone imports.
export const COMPANY = {
  fin: {
    title: 'Money', tip: 'Money: cash, loan and the books', cash: 'Cash', loan: 'Loan', of: m => `of ${m}`,
    borrow: s => `Borrow ${s}`, repay: s => `Repay ${s}`, borrowed: s => `Borrowed ${s}.`, repaid: s => `Repaid ${s}.`,
    cantBorrow: 'That is the most the bank will lend.', cantRepay: 'Not enough cash to repay.',
    interest: p => `Interest ${p}% a year, paid each month.`, broke: 'Out of money: you can\'t build or buy until the fares bring cash in. Trains keep running.',
    thisMonth: 'This month', lastMonth: 'Last month', allTime: 'All time',
    kinds: { fares: 'Fares', freight: 'Freight', running: 'Running costs', upkeep: 'Overhauls', market: 'Market', interest: 'Interest', build: 'Building', trains: 'Trains' },
    net: 'Total', pace: 'Pace', paces: { normal: 'Normal', long: 'Long game' },
    paceTips: { normal: 'A train between two villages pays for itself in about 5 minutes.', long: 'Everything trains bring in, and running costs, are halved: about 10 minutes.' },
    tabs: { money: 'Money', books: 'Books', graphs: 'Graphs', trains: 'Trains', stations: 'Stations' },
    value: 'Company value', valueShort: 'Value', valueTip: 'Cash less the loan, plus what your trains, stations, track and stores would bring in',
    repayAll: 'Repay all', interestNow: m => `Now ${m} a month.`, room: m => `You can still borrow ${m}.`, noLoan: 'You have no loan.',
    level: 'Difficulty', levels: { relaxed: 'Relaxed', normal: 'Normal', hard: 'Hard', custom: 'Custom' }, levelTip: 'Sets Income and Costs below',
    year: y => `${y}`, worth: 'Value and cash', cashLine: 'Cash', perMonth: 'Earned each month', perYear: 'Earned each year', earnedTip: 'Income less running costs, overhauls, market and interest; without building and trains', noGraph: 'The graphs start when the first month is over.',
    last12: 'Last 12 months', noTrains: 'No trains yet.', noStations: 'No passenger or goods station has been used yet.', people: n => `${n.toLocaleString('en')} on and off`,
    trainsHow: 'What each train earned less its costs, its price included.', stationsHow: 'Half of what a trip earns counts for where it began, half for where it ended.',
    income: 'Income', costs: 'Costs', incomeTip: 'Fares, freight pay and the goods you deliver', costsTip: 'Building, trains, repairs, running costs and coal, in money and in goods', times: f => `×${f < 1 ? f.toFixed(2) : f.toFixed(1)}`,
  },
  // villages and news (PLAN §38)
  village: {
    levels: ['hamlet', 'village', 'town', 'city'], info: (l, n) => `A ${l} with ${n} homes.`,
    next: (l, p) => `${p}% of the way to a ${l}`, top: 'It has grown as far as it can.',
    how: 'It grows with every passenger on or off here, faster when its stations are rated well, and with goods brought to a wood workshop or factory nearby.', none: 'No station serves it yet. It grows once passengers come and go.',
    more: n => `(and ${n} more)`, newsTitle: 'News', newsTip: 'News', noNews: 'Nothing yet. Bring a train to a village.',
    news: { first: n => `The first train serves ${n}!`, grew: (n, l) => `${n} has grown into a ${l}!` },
  },
  // where passengers are going (PLAN §39)
  going: { title: 'Going to', anywhere: 'anywhere', others: 'other places', change: s => `change at ${s}`,
    none: (names, more) => `No train takes people to ${names.join(more > 0 ? ', ' : ' or ')}${more > 0 ? ` or ${more} more ${more > 1 ? 'places' : 'place'}` : ''}.` },
};
