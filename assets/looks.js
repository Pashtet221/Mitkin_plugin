document.querySelectorAll('.ml-looks').forEach((section) => {
    if (section.classList.contains('ml-looks-home')) {
        const desktop = window.matchMedia('(min-width: 901px)');
        let alignedHeader;
        const findExternalHeader = () => {
            const gridTop = section.getBoundingClientRect().top;
            const preceding = (selector, matches) => [...document.querySelectorAll(selector)].reverse().find((element) => {
                if (!(section.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING)
                    || !matches(element.textContent.trim())) return false;
                const bounds = element.getBoundingClientRect();
                return bounds.width > 0 && bounds.bottom <= gridTop && bounds.top >= gridTop - 350;
            });
            const title = preceding('h1, h2, h3, .elementor-heading-title', (text) => /^Готовые образы$/i.test(text));
            const link = preceding('a', (text) => /^Смотреть\s+(?:коллекцию|все образы)/i.test(text));
            if (!title || !link) return null;

            const containers = '.e-con-inner, .e-con, .elementor-container, .elementor-section';
            for (let container = title.closest(containers); container; container = container.parentElement?.closest(containers)) {
                if (container.contains(link) && !container.querySelector('.wd-products')) {
                    return container;
                }
            }
            return null;
        };
        const alignToProducts = () => {
            section.style.removeProperty('--ml-home-offset');
            section.style.removeProperty('--ml-home-width');
            if (alignedHeader) {
                alignedHeader.classList.remove('ml-looks-home-header');
                alignedHeader.style.removeProperty('--ml-home-header-width');
                alignedHeader.style.removeProperty('--ml-home-header-offset');
                alignedHeader = null;
            }
            if (!desktop.matches) return;

            const sectionBounds = section.getBoundingClientRect();
            const viewport = document.documentElement.clientWidth;
            const products = [...document.querySelectorAll('.wd-products')].reverse().find((grid) => {
                if (!(section.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_PRECEDING)) return false;
                const bounds = grid.getBoundingClientRect();
                return bounds.width >= sectionBounds.width && bounds.height > 0
                    && bounds.left >= 0 && bounds.right <= viewport;
            });
            const bounds = products?.getBoundingClientRect();
            const left = bounds?.left ?? 16;
            const width = bounds?.width ?? viewport - 32;

            alignedHeader = findExternalHeader();
            if (alignedHeader) {
                alignedHeader.style.setProperty('--ml-home-header-width', `${width}px`);
                alignedHeader.classList.add('ml-looks-home-header');
                const offset = left - alignedHeader.getBoundingClientRect().left;
                alignedHeader.style.setProperty('--ml-home-header-offset', `${offset}px`);
            }

            // The Elementor container may also wrap the shortcode.
            section.style.setProperty('--ml-home-width', `${width}px`);
            const offset = left - section.getBoundingClientRect().left;
            section.style.setProperty('--ml-home-offset', `${offset}px`);
        };
        alignToProducts();
        window.addEventListener('load', alignToProducts);
        window.addEventListener('resize', alignToProducts);
    }

    const currency = JSON.parse(section.dataset.money);
    const currencySymbol = new DOMParser().parseFromString(currency.symbol, 'text/html').body.textContent;
    const price = (value) => {
        const parts = value.toFixed(currency.decimals).split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, () => currency.thousand);
        const amount = parts.join(currency.decimal);
        return currency.format.replace(/%([12])\$s/g, (_, index) => index === '1' ? currencySymbol : amount)
            .replace(/&nbsp;/g, '\u00a0');
    };

    section.querySelectorAll('.ml-card').forEach((card) => {
        const slides = [...card.querySelectorAll('.ml-slide')];
        const pagination = card.querySelector('.ml-cover-dots');
        if (pagination) {
            const dots = [...pagination.querySelectorAll('.ml-cover-dot')];
            let current = 0;
            dots.forEach((dot, index) => {
                dot.addEventListener('click', () => {
                    if (index === current) return;
                    slides[current].hidden = true;
                    dots[current].removeAttribute('aria-current');
                    slides[index].hidden = false;
                    dot.setAttribute('aria-current', 'true');
                    current = index;
                });
            });
            pagination.hidden = false;
        }

        const dialog = card.querySelector('dialog');
        const form = dialog.querySelector('form');
        const open = card.querySelector('.ml-open');
        const add = form.querySelector('.ml-add');
        const message = form.querySelector('.ml-error');
        const rows = [...form.querySelectorAll('.ml-row')];
        let pending = false;

        function update() {
            const selection = {};
            let count = 0;
            let missing = false;
            let base = 0;
            let discounted = 0;

            rows.forEach((row) => {
                const checkbox = row.querySelector('.ml-select');
                const sizes = row.querySelector('.ml-size');
                const option = sizes ? sizes.querySelector('.ml-choice:checked') : row.querySelector('.ml-choice');
                const amounts = option || sizes;
                if (!amounts) return;
                if (sizes) sizes.disabled = !checkbox.checked || pending;
                row.classList.toggle('ml-excluded', !checkbox.checked);
                row.querySelector('.ml-line-price').textContent = price(Number(amounts.dataset.price));

                if (!checkbox.checked) return;
                count += 1;
                base += Number(amounts.dataset.price);
                discounted += Number(amounts.dataset.sale);
                if (!option) {
                    missing = true;
                } else {
                    selection[row.dataset.product] = Number(option.value);
                }
            });

            const complete = form.dataset.complete === '1' && count === rows.length;
            form.querySelector('.ml-discount').hidden = !complete;
            form.querySelector('[data-base]').textContent = price(base);
            form.querySelector('[data-discount]').textContent = '−' + price(Math.max(0, base - discounted));
            form.querySelector('[data-total]').textContent = price(complete ? discounted : base);
            add.disabled = pending || count === 0;
            return { selection, missing };
        }

        open.addEventListener('click', () => {
            dialog.showModal();
            dialog.querySelector('.ml-close').focus();
            update();
        });
        dialog.querySelector('.ml-close').addEventListener('click', () => {
            if (!pending) dialog.close();
        });
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog && !pending) dialog.close();
        });
        dialog.addEventListener('cancel', (event) => {
            if (pending) event.preventDefault();
        });
        dialog.addEventListener('close', () => {
            open.focus();
            message.hidden = true;
        });
        form.addEventListener('change', () => {
            message.hidden = true;
            update();
        });
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (pending) return;
            const { selection, missing } = update();
            if (missing) {
                message.textContent = 'Выберите размер каждой отмеченной вещи.';
                message.hidden = false;
                rows.map((row) => row.querySelector('.ml-size'))
                    .find((sizes) => sizes && !sizes.disabled && !sizes.querySelector('.ml-choice:checked'))
                    ?.querySelector('.ml-choice')?.focus();
                return;
            }
            if (!Object.keys(selection).length) return;

            pending = true;
            message.hidden = true;
            add.textContent = 'Добавляем…';
            rows.forEach((row) => {
                const checkbox = row.querySelector('.ml-select');
                if (row.querySelector('.ml-choice')) checkbox.disabled = true;
            });
            update();
            try {
                const response = await fetch(section.dataset.endpoint, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'X-MITKIN-Look-Request': '1' },
                    body: new URLSearchParams({
                        look: form.elements.look.value,
                        selection: JSON.stringify(selection)
                    })
                });
                const result = await response.json();
                if (!result.success) {
                    throw new Error(result.data?.message || 'Не удалось добавить образ.');
                }
                window.location.assign(section.dataset.cart);
            } catch (error) {
                message.textContent = error instanceof SyntaxError || error instanceof TypeError
                    ? 'Не удалось получить ответ. Откройте корзину, чтобы проверить, добавился ли образ.'
                    : error.message;
                message.hidden = false;
                pending = false;
                add.textContent = 'Добавить в корзину';
                rows.forEach((row) => {
                    if (row.querySelector('.ml-choice')) row.querySelector('.ml-select').disabled = false;
                });
                update();
            }
        });
    });
});
