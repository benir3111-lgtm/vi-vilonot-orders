// מבנה המערכת של וי וילונות. הפורמט המלא: library/blueprint-format.md של הכישור lazy-app
window.BLUEPRINT = {
  id: 'vi-vilonot-orders',
  name: 'וי וילונות · הזמנות',
  purpose: 'כל ההזמנות, הלקוחות והספקים במקום אחד: מה הרווחת על כל הזמנה, מי עוד חייב לך, וכמה אתה חייב לכל ספק.',
  owner: '',
  style: 'clean-pro',
  styleOptions: ['clean-pro', 'bold-dark', 'soft-air'],
  brand: { accent: '#C9A04E', logo: 'icon.svg' },
  cover: '',

  roles: [
    { id: 'owner', label: 'בעל העסק', can: 'רואה ועורך הכל: הזמנות, לקוחות, ספקים, רווחים ותשלומים' }
  ],

  tables: [
    {
      id: 'orders', label: 'הזמנות', item: 'הזמנה', gender: 'f', icon: 'file',
      title: 'customer', subtitle: 'fabric', status: 'status', date: 'install', money: 'price',
      board: true,
      fields: [
        { id: 'customer', label: 'לקוח', type: 'relation', table: 'customers', required: true },
        { id: 'sizes', label: 'מידות החלונות (שורה לכל חלון)', type: 'longtext' },
        { id: 'photoBefore', label: 'תמונות של החלון לפני', type: 'photos' },
        { id: 'fabric', label: 'סוג בד', type: 'select', options: ['קרפ', 'פשתן', 'רומאי', 'זברה', 'גלילה', 'וניציאני', 'אחר'] },
        { id: 'photoChosen', label: 'צילום הבד שנבחר', type: 'photos' },
        { id: 'fabricStock', label: 'בד במלאי', type: 'select', options: ['כן', 'לא'] },
        { id: 'fabricPrice', label: 'מחיר הבד', type: 'money' },
        { id: 'chosenNote', label: 'הערה על הבד שנבחר', type: 'longtext' },
        { id: 'status', label: 'שלב', type: 'status', options: [
          { v: 'לקוח חדש', color: 'red' },
          { v: 'ביקור מדידה', color: 'orange' },
          { v: 'הצעת מחיר', color: 'yellow' },
          { v: 'בתפירה', color: 'blue' },
          { v: 'מוכן להתקנה', color: 'teal' },
          { v: 'הותקן, מחכה לתשלום', color: 'purple' },
          { v: 'שולם', color: 'green', done: true },
          { v: 'לא רלוונטי', color: 'gray', done: true }
        ] },
        { id: 'orderDate', label: 'תאריך הזמנה', type: 'date' },
        { id: 'visit', label: 'ביקור מדידה', type: 'datetime' },
        { id: 'install', label: 'התקנה', type: 'datetime' },
        { id: 'photoAfter', label: 'תמונות אחרי ההתקנה', type: 'photos' },
        { id: 'price', label: 'מחיר ללקוח', type: 'money' },
        { id: 'paid', label: 'הלקוח שילם עד עכשיו', type: 'money' },
        { id: 'payMethod', label: 'איך שילם', type: 'select', options: ['מזומן', 'העברה', 'ביט', 'צ׳ק', 'אשראי'] },
        { id: 'notes', label: 'הערות (רק בשבילך, לא נשלח ללקוח)', type: 'longtext' }
      ]
    },
    {
      id: 'customers', label: 'לקוחות', item: 'לקוח', gender: 'm', icon: 'users',
      title: 'name', subtitle: 'area',
      fields: [
        { id: 'name', label: 'שם', type: 'text', required: true },
        { id: 'phone', label: 'טלפון', type: 'phone' },
        { id: 'email', label: 'מייל', type: 'email' },
        { id: 'area', label: 'אזור', type: 'text' },
        { id: 'address', label: 'כתובת', type: 'text' },
        { id: 'source', label: 'הגיע מ', type: 'select', options: ['וואטסאפ', 'האתר', 'המלצה', 'לקוח חוזר', 'פייסבוק או אינסטגרם', 'אחר'] },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'purchases', label: 'קניות מספקים', item: 'קנייה', gender: 'f', icon: 'box',
      title: 'what', subtitle: 'supplier', date: 'date', money: 'amount',
      fields: [
        { id: 'order', label: 'להזמנה (ריק = הוצאה כללית של העסק)', type: 'relation', table: 'orders' },
        { id: 'supplier', label: 'ספק', type: 'relation', table: 'suppliers', required: true },
        { id: 'what', label: 'מה קנית', type: 'text', required: true },
        { id: 'amount', label: 'כמה עלה', type: 'money', required: true },
        { id: 'date', label: 'תאריך', type: 'date' }
      ]
    },
    {
      id: 'suppliers', label: 'ספקים', item: 'ספק', gender: 'm', icon: 'star',
      title: 'name', subtitle: 'supplies',
      fields: [
        { id: 'name', label: 'שם הספק', type: 'text', required: true },
        { id: 'phone', label: 'טלפון', type: 'phone' },
        { id: 'supplies', label: 'מה קונים אצלו', type: 'text' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'supplierPayments', label: 'תשלומים לספקים', item: 'תשלום לספק', gender: 'm', icon: 'calendar',
      title: 'what', subtitle: 'supplier', date: 'date', money: 'amount',
      fields: [
        { id: 'supplier', label: 'ספק', type: 'relation', table: 'suppliers', required: true },
        { id: 'what', label: 'על מה', type: 'text', required: true },
        { id: 'amount', label: 'סכום', type: 'money', required: true },
        { id: 'date', label: 'תאריך', type: 'date' },
        { id: 'method', label: 'איך שילמת', type: 'select', options: ['העברה', 'מזומן', 'צ׳ק', 'ביט'] }
      ]
    }
  ],

  nav: ['orders', 'customers', 'suppliers'],
  extraNav: [{ view: 'money', label: 'כסף', icon: 'wallet' }, { view: 'ready', label: 'מוכן', icon: 'camera' }, { view: 'visits', label: 'לו״ז להצעת מחיר', icon: 'edit' }, { view: 'install', label: 'לו״ז למתקין', icon: 'calendar' }, { view: 'transfers', label: 'העברות', icon: 'download' }, { view: 'parts', label: 'אביזרים', icon: 'wrench' }],
  hideMore: true,

  dashboard: {
    kpis: [
      { label: 'לקוחות חדשים', table: 'orders', count: { status: 'לקוח חדש' } },
      { label: 'בתפירה', table: 'orders', count: { status: 'בתפירה' } },
      { label: 'מחכים לתשלום', table: 'orders', count: { status: 'הותקן, מחכה לתשלום' } },
      { label: 'הזמנות פתוחות', table: 'orders', count: { status: ['ביקור מדידה', 'הצעת מחיר', 'בתפירה', 'מוכן להתקנה'] } }
    ],
    upcoming: { table: 'orders', field: 'install', days: 7 },
    focus: { table: 'orders', where: { status: ['לקוח חדש', 'הצעת מחיר'] }, label: 'מחכים לתשובה ממך' }
  },

  automations: [
    { label: 'רווח לכל הזמנה: מחיר ללקוח פחות כל הקניות מהספקים', status: 'פעיל' },
    { label: 'כמה אתה חייב לכל ספק: על מה שהתקבל, ובנפרד על הזמנות חדשות', status: 'פעיל' },
    { label: 'סיכום חודשי: מכירות, קניות ורווח, במקום השורות הצהובות', status: 'פעיל' },
    { label: 'רשימת מי עוד לא שילם, עם כמה נשאר', status: 'פעיל' },
    { label: 'התראה על הזמנה שעוברת 21 ימי הספקה', status: 'פעיל' },
    { label: 'הודעת וואטסאפ מוכנה ללקוח עם הסכום שנשאר לשלם', status: 'פעיל' },
    { label: 'הצעת מחיר ואישור הזמנה מסודרים ללקוח, בוואטסאפ או במייל', status: 'פעיל' },
    { label: 'הצעת מחיר ואישור הזמנה כקובץ PDF עם הלוגו, המידות והתנאים שלך', status: 'פעיל' },
    { label: 'יומן ביקורים והתקנות של השבוע', status: 'פעיל' }
  ],

  publicForms: [],

  samples: {
    customers: [
      { id: 'c1', name: 'משפחת גולדברג', phone: '050-4127783', area: 'בני ברק', address: 'רח׳ רבי עקיבא 88', source: 'המלצה' },
      { id: 'c2', name: 'רחלי שפירא', phone: '052-7614402', area: 'אלעד', address: 'רח׳ רבי יהודה הנשיא 12', source: 'וואטסאפ' },
      { id: 'c3', name: 'יוסי ביטון', phone: '054-3398120', area: 'רחובות', source: 'האתר' },
      { id: 'c4', name: 'מלכי וסרמן', phone: '053-4471905', area: 'ירושלים', address: 'רמות, רח׳ צפרירים 4', source: 'לקוח חוזר' },
      { id: 'c5', name: 'שרה לוי', phone: '058-3216677', area: 'פתח תקווה', source: 'פייסבוק או אינסטגרם' },
      { id: 'c6', name: 'דבורה אפשטיין', phone: '050-8823314', area: 'נתניה', source: 'המלצה' },
      { id: 'c7', name: 'אולם אחיסמך', phone: '03-9071122', area: 'אחיסמך', source: 'וואטסאפ', notes: 'אולם אירועים, 6 חלונות גדולים' },
      { id: 'c8', name: 'נחמה רכס', phone: '052-6410098', area: 'רכסים', source: 'האתר' }
    ],
    suppliers: [
      { id: 's1', name: 'פאדי', supplies: 'בדים: קרפ ופשתן' },
      { id: 's2', name: 'אלי', supplies: 'בדים ותפירה' },
      { id: 's3', name: 'דקוליין', supplies: 'מסילות ומוטות' },
      { id: 's4', name: 'דקורית', supplies: 'גלילה, רומאי וזברה' }
    ],
    orders: [
      { id: 'o1', customer: 'c1', fabric: 'קרפ', status: 'בתפירה', orderDate: '-24d', install: '+2d 10:00', price: 3490, paid: 1500, payMethod: 'העברה', sizes: ['סלון: 3.20 על 2.60', 'חדר שינה: 1.80 על 2.40', 'חדר ילדים: 1.80 על 2.40'].join('\n') },
      { id: 'o2', customer: 'c2', fabric: 'זברה', status: 'מוכן להתקנה', orderDate: '-5d', install: 'today 16:00', price: 2230, paid: 800, payMethod: 'ביט' },
      { id: 'o3', customer: 'c3', fabric: 'פשתן', status: 'הצעת מחיר', orderDate: '-3d', visit: '-2d 18:00', price: 1720 },
      { id: 'o4', customer: 'c4', fabric: 'רומאי', status: 'הותקן, מחכה לתשלום', orderDate: '-30d', install: '-3d 11:00', price: 1290, paid: 500, payMethod: 'מזומן' },
      { id: 'o5', customer: 'c5', status: 'לקוח חדש', orderDate: 'today' },
      { id: 'o6', customer: 'c6', fabric: 'קרפ', status: 'ביקור מדידה', orderDate: '-1d', visit: '+1d 19:30' },
      { id: 'o7', customer: 'c7', fabric: 'פשתן', status: 'שולם', orderDate: '-40d', install: '-18d 09:00', price: 6498, paid: 6498, payMethod: 'העברה' },
      { id: 'o8', customer: 'c8', fabric: 'קרפ', status: 'שולם', orderDate: '-4d', install: '-1d 12:00', price: 1384, paid: 1384, payMethod: 'מזומן' }
    ],
    purchases: [
      { id: 'p1', order: 'o1', supplier: 's1', what: 'בד קרפ 14 מטר', amount: 762, date: '-23d' },
      { id: 'p2', order: 'o1', supplier: 's2', what: 'תפירה', amount: 390, date: '-20d' },
      { id: 'p3', order: 'o1', supplier: 's3', what: 'מסילות ל-3 חדרים', amount: 210, date: '-20d' },
      { id: 'p4', order: 'o2', supplier: 's4', what: '4 זברה לפי מידה', amount: 1040, date: '-4d' },
      { id: 'p5', order: 'o4', supplier: 's4', what: 'רומאי וגלילה', amount: 406, date: '-28d' },
      { id: 'p6', order: 'o7', supplier: 's1', what: 'פשתן 40 מטר', amount: 1510, date: '-38d' },
      { id: 'p7', order: 'o7', supplier: 's2', what: 'תפירה ל-6 חלונות', amount: 1135, date: '-35d' },
      { id: 'p8', order: 'o8', supplier: 's1', what: 'בד קרפ 6 מטר', amount: 436, date: '-3d' }
    ],
    supplierPayments: [
      { id: 'sp1', supplier: 's1', what: 'תשלום על החודש שעבר', amount: 2000, date: '-15d', method: 'העברה' },
      { id: 'sp2', supplier: 's2', what: 'תפירה של האולם', amount: 1135, date: '-30d', method: 'מזומן' },
      { id: 'sp3', supplier: 's4', what: 'מקדמה', amount: 1000, date: '-10d', method: 'העברה' },
      { id: 'sp4', supplier: 's3', what: 'מסילות', amount: 210, date: '-19d', method: 'ביט' },
      { id: 'sp5', supplier: 's1', what: 'השלמה', amount: 500, date: '-5d', method: 'העברה' },
      { id: 'sp6', supplier: 's2', what: 'תפירה גולדברג', amount: 200, date: '-2d', method: 'מזומן' }
    ]
  }
};
