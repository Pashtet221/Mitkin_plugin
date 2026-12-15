jQuery(($) => {
    const titleText = /^Часто покупают вместе$/i;
    const blocks = new Set(document.querySelectorAll('.wd-fbt'));
    document.querySelectorAll('h2, h3, h4, .title, .wd-fbt-title').forEach((heading) => {
        if (!titleText.test(heading.textContent.trim())) return;
        const widget = heading.closest('.elementor-widget, .wd-single-fbt, .wd-fbt');
        if (widget?.querySelector('form input[type="checkbox"]')) blocks.add(widget);
    });

    blocks.forEach((block) => {
        block.classList.add('ml-woodmart-look');
        const title = [...block.querySelectorAll('h2, h3, h4, .title, .wd-fbt-title')].find((heading) => titleText.test(heading.textContent.trim()));
        if (title) title.textContent = 'Соберите готовый образ';

        const track = block.querySelector('.wd-carousel-wrap, .swiper-wrapper');
        if (track) track.classList.add('ml-woodmart-look-items');

        const form = block.querySelector('form');
        if (!form) return;
        const status = document.createElement('p');
        status.className = 'ml-product-look-confirmation';
        status.setAttribute('role', 'status');
        status.hidden = true;
        form.append(status);

        let pending = false;
        form.addEventListener('submit', () => {
            pending = true;
            status.hidden = true;
        }, true);
        form.addEventListener('click', (event) => {
            if (event.target.closest('button[type="submit"], .single_add_to_cart_button, .wd-fbt-add-to-cart')) {
                pending = true;
                status.hidden = true;
            }
        }, true);
        const confirm = () => {
            pending = false;
            status.hidden = false;
            status.textContent = 'Товары добавлены в корзину.';
        };
        $(document.body).on('added_to_cart', (_event, _fragments, _hash, button) => {
            if (pending && button && form.contains(button.jquery ? button[0] : button)) confirm();
        });
        $(document).on('ajaxSuccess', (_event, xhr, settings) => {
            if (!pending) return;
            const request = settings.url + '&' + (typeof settings.data === 'string' ? settings.data : settings.data?.action || '');
            if (!/(?:woodmart|wd)[_-](?:fbt|frequently)[\w-]*/i.test(request)) return;
            const result = xhr.responseJSON;
            if (result && result.success !== false && (result.success === true || result.fragments) && !result.error) confirm();
        });
    });
});
