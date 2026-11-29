const input = document.getElementById('countryInput');
const btn = document.getElementById('searchBtn');
const card = document.getElementById('resultCard');
const errorMsg = document.getElementById('errorMsg');

// Собираем базовые адреса безопасно, чтобы браузер не обрезал их при копировании
const WIKI_API = ['https:', '', 'ru.wikipedia.org', 'w', 'api.php'].join('/');
const WD_API = ['https:', '', 'www.wikidata.org', 'w', 'api.php'].join('/');

async function fetchCountryData() {
  const query = input.value.trim();
  if (!query) return;

  errorMsg.style.display = 'none';
  card.classList.remove('active');

  try {
    // 1. Формируем параметры запроса к Википедии через URLSearchParams
    const wikiParams = new URLSearchParams({
      action: 'query',
      titles: query,
      redirects: '1',
      prop: 'pageprops|pageimages|extracts',
      exintro: '1',
      explaintext: '1',
      pithumbsize: '400',
      format: 'json',
      origin: '*'
    });

    const wikiRes = await fetch(WIKI_API + '?' + wikiParams.toString());
    if (!wikiRes.ok) throw new Error('Ошибка при обращении к Википедии');
    
    const wikiData = await wikiRes.json();
    const pages = wikiData.query.pages;
    const pageId = Object.keys(pages).at(0);
    const page = pages[pageId];

    if (!page || pageId === '-1' || !page.pageprops || !page.pageprops.wikibase_item) {
      throw new Error('Страна не найдена. Введите название на русском (например: Россия, Франция, Япония).');
    }

    const wikidataId = page.pageprops.wikibase_item;

    // 2. Формируем параметры запроса к Wikidata
    const wdParams = new URLSearchParams({
      action: 'wbgetentities',
      ids: wikidataId,
      props: 'claims|labels',
      languages: 'ru',
      format: 'json',
      origin: '*'
    });

    const wdRes = await fetch(WD_API + '?' + wdParams.toString());
    const wdData = await wdRes.json();
    const claims = wdData.entities[wikidataId]?.claims || {};

    const getNumber = (prop) => {
      const val = claims[prop]?.at(0)?.mainsnak?.datavalue?.value?.amount;
      return val ? Math.round(parseFloat(val)).toLocaleString('ru-RU') : null;
    };

    const getEntityId = (prop) => claims[prop]?.at(0)?.mainsnak?.datavalue?.value?.id;

    const capitalId = getEntityId('P36');
    const currencyId = getEntityId('P38');
    const continentId = getEntityId('P30');

    const idsToFetch = [capitalId, currencyId, continentId].filter(Boolean).join('|');
    let labels = {};
    if (idsToFetch) {
      const labelsParams = new URLSearchParams({
        action: 'wbgetentities',
        ids: idsToFetch,
        props: 'labels',
        languages: 'ru',
        format: 'json',
        origin: '*'
      });
      const labelsRes = await fetch(WD_API + '?' + labelsParams.toString());
      const labelsData = await labelsRes.json();
      for (const id of Object.keys(labelsData.entities || {})) {
        labels[id] = labelsData.entities[id]?.labels?.ru?.value;
      }
    }

    // 3. Заполнение карточки
    const flagImg = document.getElementById('flagImg');
    if (page.thumbnail && page.thumbnail.source) {
      flagImg.src = page.thumbnail.source;
      flagImg.style.display = 'block';
    } else {
      flagImg.style.display = 'none';
    }

    const population = getNumber('P1082');
    const area = getNumber('P2046');

    document.getElementById('countryName').textContent = page.title;
    document.getElementById('officialName').textContent = page.extract ? page.extract.split('.').at(0) : page.title;
    document.getElementById('capital').textContent = labels[capitalId] || 'Нет данных';
    document.getElementById('region').textContent = labels[continentId] || 'Нет данных';
    document.getElementById('population').textContent = population ? population + ' чел.' : 'Нет данных';
    document.getElementById('area').textContent = area ? area + ' км²' : 'Нет данных';
    document.getElementById('currency').textContent = labels[currencyId] || 'Нет данных';

    card.classList.add('active');
  } catch (error) {
    errorMsg.textContent = error.message;
    errorMsg.style.display = 'block';
  }
}

btn.addEventListener('click', fetchCountryData);

input.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    fetchCountryData();
  }
});
