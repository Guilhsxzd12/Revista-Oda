import { sections } from './edition.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

const selection = document.querySelector('#selection');
const whatsapp = 'https://wa.me/5493757439636';
for (const section of sections) {
  const chapter = element('section', 'chapter');
  chapter.id = section.id;
  chapter.setAttribute('aria-labelledby', section.id + '-title');

  const heading = element('div', 'chapter-heading');
  const title = element('h2', '', section.title);
  title.id = section.id + '-title';
  heading.append(title);
  if (section.intro) heading.append(element('p', '', section.intro));
  chapter.append(heading);

  const grid = element('div', 'product-grid');
  for (const product of section.products) {
    const article = element('article', 'product');
    const figure = element('div', 'product-image');
    const photo = element('img', '');
    photo.src = product.image;
    photo.loading = 'lazy';
    photo.decoding = 'async';
    photo.alt = '';
    figure.append(photo);
    if (product.label) figure.append(element('span', 'product-label', product.label));

    const body = element('div', 'product-body');
    const details = element('p', 'details');
    for (const [index, part] of product.details.split(/(\$[\d.]+)/).entries()) {
      details.append(index % 2 ? element('strong', 'price', part) : document.createTextNode(part));
    }
    const description = element('p', 'description');
    description.append(element('strong', '', 'Ideal para: '), product.ideal);
    const contact = element('a', 'product-contact', 'Consultar por WhatsApp ↗');
    contact.href = whatsapp + '?text=' + encodeURIComponent('Hola Oda, quisiera consultar por este regalo de la revista: ' + product.details);
    body.append(element('h3', '', product.headline), description, details, contact);
    article.append(figure, body);
    grid.append(article);
  }
  chapter.append(grid);
  selection.append(chapter);
}
