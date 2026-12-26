const mitkinLooksEnableArrows = (gallery, onStep) => {
    const arrows = gallery.querySelector('.ml-gallery-arrows');
    if (!arrows) return;
    arrows.querySelectorAll('button').forEach((button) => {
        button.addEventListener('click', () => onStep(Number(button.dataset.direction)));
    });
    arrows.hidden = false;
};

const mitkinLooksEnableSwipe = (gallery, onSwipe, controls) => {
    let start;
    const finishSwipe = (point) => {
        if (!start) return;
        const origin = start;
        start = null;
        if (!point) return;
        const dx = point.clientX - origin.x;
        const dy = point.clientY - origin.y;
        if (Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            onSwipe(dx < 0 ? 1 : -1);
        }
    };
    const cancelSwipe = () => { start = null; };

    if ('ontouchstart' in window) {
        // Touch events continue to report the gesture on mobile browsers that cancel its pointer stream.
        gallery.addEventListener('touchstart', (event) => {
            cancelSwipe();
            if (event.touches.length !== 1 || controls?.contains(event.target)) return;
            const touch = event.touches[0];
            start = {id: touch.identifier, x: touch.clientX, y: touch.clientY};
        }, { passive: true });
        gallery.addEventListener('touchend', (event) => {
            if (!start) return;
            const touch = Array.from(event.changedTouches).find((point) => point.identifier === start.id);
            finishSwipe(touch);
        }, { passive: true });
        gallery.addEventListener('touchcancel', cancelSwipe, { passive: true });
    } else {
        gallery.addEventListener('pointerdown', (event) => {
            if (event.pointerType !== 'touch' || !event.isPrimary || controls?.contains(event.target)) return;
            start = {id: event.pointerId, x: event.clientX, y: event.clientY};
        });
        gallery.addEventListener('pointerup', (event) => {
            if (start?.id === event.pointerId) finishSwipe(event);
        });
        gallery.addEventListener('pointercancel', cancelSwipe);
    }

    return cancelSwipe;
};

document.querySelectorAll('.ml-looks').forEach((section) => {
    if (section.classList.contains('ml-looks-home')) {
        const desktop = window.matchMedia('(min-width: 901px)');
        let alignedLabels = [];
        const findExternalLabels = () => {
            const gridTop = section.getBoundingClientRect().top;
            const preceding = (selector, matches) => [...document.querySelectorAll(selector)].reverse().find((element) => {
                if (!(section.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING)
                    || !matches(element.textContent.trim())) return false;
                const bounds = element.getBoundingClientRect();
                return bounds.width > 0 && bounds.bottom <= gridTop && bounds.top >= gridTop - 350;
            });
            const title = preceding('h1, h2, h3, .elementor-heading-title', (text) => /^Готовые образы$/i.test(text));
            if (!title) return [];

            const caption = preceding('p, .elementor-heading-title', (text) => /^Скидка\s+7%\s+при покупке/i.test(text));
            const link = preceding('a', (text) => /^Смотреть\s+(?:коллекцию|все образы)/i.test(text));
            return [
                [title, 'left'],
                ...(caption ? [[caption, 'left']] : []),
                ...(link ? [[link, 'right']] : []),
            ];
        };
        const alignToProducts = () => {
            section.style.removeProperty('--ml-home-offset');
            section.style.removeProperty('--ml-home-width');
            alignedLabels.forEach((element) => {
                element.classList.remove('ml-looks-home-label');
                element.style.removeProperty('--ml-home-label-offset');
            });
            alignedLabels = [];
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

            section.style.setProperty('--ml-home-offset', `${left - sectionBounds.left}px`);
            section.style.setProperty('--ml-home-width', `${width}px`);

            if (!section.querySelector('.ml-intro')) {
                const grid = section.querySelector('.ml-grid').getBoundingClientRect();
                alignedLabels = findExternalLabels().map(([element, edge]) => {
                    const offset = grid[edge] - element.getBoundingClientRect()[edge];
                    element.style.setProperty('--ml-home-label-offset', `${offset}px`);
                    element.classList.add('ml-looks-home-label');
                    return element;
                });
            }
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
        const pagination = card.querySelector('.ml-card-photo-pagination');
        if (pagination) {
            const dots = [...pagination.querySelectorAll('.ml-card-photo-dot')];
            let current = 0;
            const showSlide = (index) => {
                if (index === current) return;
                slides[current].hidden = true;
                dots[current].removeAttribute('aria-current');
                slides[index].hidden = false;
                dots[index].setAttribute('aria-current', 'true');
                current = index;
            };
            dots.forEach((dot, index) => {
                dot.addEventListener('click', () => showSlide(index));
            });

            const step = (direction) => showSlide((current + direction + slides.length) % slides.length);
            mitkinLooksEnableArrows(pagination.parentElement, step);
            const mobile = window.matchMedia('(max-width: 680px)');
            mitkinLooksEnableSwipe(card.querySelector('.ml-cover-image'), (direction) => {
                if (mobile.matches) step(direction);
            });
            pagination.hidden = false;
        }

        const dialog = card.querySelector('dialog');
        const gallery = dialog.querySelector('.ml-look-photo');
        const controls = gallery?.querySelector('.ml-dialog-gallery-controls');
        if (controls) {
            const photos = [...gallery.querySelectorAll('.ml-dialog-slide')];
            const dots = [...controls.querySelectorAll('.ml-photo-dot')];
            const mobile = window.matchMedia('(max-width: 680px)');
            let current = 0;

            const showPhoto = (index) => {
                const next = (index + photos.length) % photos.length;
                if (next === current) return;
                photos[current].hidden = true;
                dots[current].removeAttribute('aria-current');
                current = next;
                photos[current].hidden = false;
                dots[current].setAttribute('aria-current', 'true');
            };
            dots.forEach((button) => {
                button.addEventListener('click', (event) => {
                    event.stopPropagation();
                    showPhoto(Number(button.dataset.mlPhotoIndex));
                });
            });
            const step = (direction) => showPhoto(current + direction);
            mitkinLooksEnableArrows(gallery, step);
            const cancelSwipe = mitkinLooksEnableSwipe(gallery, step, controls);

            const resetForDesktop = () => {
                cancelSwipe();
                if (!mobile.matches) showPhoto(0);
            };
            if (mobile.addEventListener) {
                mobile.addEventListener('change', resetForDesktop);
            } else if (mobile.addListener) {
                mobile.addListener(resetForDesktop);
            }
            controls.hidden = false;
        }
        const form = dialog.querySelector('form');
        const triggers = card.querySelectorAll('.ml-open, .ml-look-title-button');
        let activeTrigger;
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

        triggers.forEach((trigger) => {
            trigger.addEventListener('click', () => {
                activeTrigger = trigger;
                dialog.showModal();
                dialog.querySelector('.ml-close').focus();
                update();
            });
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
            activeTrigger?.focus();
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
            let result;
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
                result = await response.json();
                if (!response.ok || !result?.fragments || typeof result.cart_hash !== 'string') {
                    throw new Error(result?.data?.message || 'Не удалось добавить образ.');
                }
            } catch (error) {
                message.textContent = error instanceof SyntaxError || error instanceof TypeError
                    ? 'Не удалось получить ответ. Откройте корзину, чтобы проверить, добавился ли образ.'
                    : error.message;
                message.hidden = false;
                return;
            } finally {
                pending = false;
                add.textContent = 'Добавить в корзину';
                rows.forEach((row) => {
                    if (row.querySelector('.ml-choice')) row.querySelector('.ml-select').disabled = false;
                });
                update();
            }

            dialog.close();
            const $body = jQuery(document.body);
            if (section.dataset.cartContext === 'cart') {
                $body.trigger('wc_update_cart');
            } else if (section.dataset.cartContext === 'checkout') {
                $body.trigger('update_checkout');
            } else {
                $body.trigger('added_to_cart', [result.fragments, result.cart_hash, jQuery(add)]);
                const drawer = document.querySelector('.cart-widget-side');
                const overlay = document.querySelector('.wd-close-side');
                const isSidePanelOpen = () => document.querySelector(
                    '.cart-widget-side.wd-opened, .wd-close-side.wd-close-side-opened'
                );
                if ((drawer || overlay) && !isSidePanelOpen()) {
                    // Let the theme finish handling added_to_cart before using its header control.
                    const observer = new MutationObserver(() => {
                        if (isSidePanelOpen()) {
                            window.clearTimeout(fallback);
                            observer.disconnect();
                        }
                    });
                    const fallback = window.setTimeout(() => {
                        observer.disconnect();
                        if (isSidePanelOpen()) return;
                        const opener = [...document.querySelectorAll(
                            '.wd-header-cart a, .wd-header-cart button, .cart-widget-opener a, a.cart-widget-opener, button.cart-widget-opener'
                        )].find((element) => element.getClientRects().length > 0);
                        if (opener) {
                            opener.addEventListener('click', (event) => event.preventDefault(), { once: true });
                            opener.click();
                        } else {
                            $body.trigger('wdOpenWidgetCart');
                        }
                    }, 600);
                    [drawer, overlay].filter(Boolean).forEach((element) => {
                        observer.observe(element, { attributes: true, attributeFilter: ['class'] });
                    });
                }
            }
        });
    });
});
