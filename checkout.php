<?php
defined('ABSPATH') || exit;

add_filter('woocommerce_order_button_text', static function () {
    return 'Оформить заказ';
}, PHP_INT_MAX);

// Scope presentation filters to the classic order review, including AJAX refreshes.
add_action('woocommerce_before_template_part', static function ($template) {
    if ($template === 'checkout/review-order.php') {
        add_filter('woocommerce_get_item_data', 'mitkin_looks_checkout_item_data', 20, 2);
        add_filter('woocommerce_cart_item_name', 'mitkin_looks_checkout_item_name', 100, 3);
        add_filter('woocommerce_cart_item_subtotal', 'mitkin_looks_checkout_item_subtotal', 100, 3);
        add_filter('woocommerce_cart_subtotal', 'mitkin_looks_checkout_cart_subtotal', 5, 3);
        add_action('woocommerce_review_order_before_order_total', 'mitkin_looks_checkout_discount_row');
    }
});
add_action('woocommerce_after_template_part', static function ($template) {
    if ($template === 'checkout/review-order.php') {
        remove_filter('woocommerce_get_item_data', 'mitkin_looks_checkout_item_data', 20);
        remove_filter('woocommerce_cart_item_name', 'mitkin_looks_checkout_item_name', 100);
        remove_filter('woocommerce_cart_item_subtotal', 'mitkin_looks_checkout_item_subtotal', 100);
        remove_filter('woocommerce_cart_subtotal', 'mitkin_looks_checkout_cart_subtotal', 5);
        remove_action('woocommerce_review_order_before_order_total', 'mitkin_looks_checkout_discount_row');
    }
});

function mitkin_looks_checkout_item_data($data, $item) {
    if (!empty($item['_mitkin_group'])) {
        foreach ($data as $index => $entry) {
            if ($entry['key'] === 'Готовый образ' && $entry['value'] === $item['_mitkin_look_name']) {
                unset($data[$index]);
            }
        }
    }
    return $data;
}

function mitkin_looks_checkout_item_name($name, $item, $key) {
    if (empty($item['_mitkin_group'])) {
        return $name;
    }
    $group = mitkin_looks_cart_groups(WC()->cart)[$item['_mitkin_group']] ?? [];
    if (array_key_first($group) !== $key) {
        return $name;
    }

    $title = 'Готовый образ «' . $item['_mitkin_look_name'] . '»';
    $note = mitkin_looks_group_complete($group) ? 'Выгода 7%' : 'Выбранные вещи · без скидки';
    return '<span class="ml-checkout-look-heading"><strong>' . esc_html($title)
        . '</strong><small>' . esc_html($note) . '</small></span>' . $name;
}

function mitkin_looks_checkout_line_amounts($item, $cart) {
    $including_tax = $cart->display_prices_including_tax();
    $subtotal = (float) $item['line_subtotal'];
    if ($including_tax) {
        $subtotal += (float) $item['line_subtotal_tax'];
    }
    if (!isset($item['_mitkin_base_price'])) {
        return [$subtotal, $subtotal];
    }

    $price = ['qty' => $item['quantity'], 'price' => $item['_mitkin_base_price']];
    $base = $including_tax ? wc_get_price_including_tax($item['data'], $price)
        : wc_get_price_excluding_tax($item['data'], $price);
    $base = round($base, wc_get_price_decimals());
    return [max($base, $subtotal), $subtotal];
}

function mitkin_looks_checkout_item_subtotal($html, $item, $key) {
    if (empty($item['_mitkin_group'])) {
        return $html;
    }

    $cart = WC()->cart;
    $group = mitkin_looks_cart_groups($cart)[$item['_mitkin_group']] ?? [];
    [$base, $subtotal] = mitkin_looks_checkout_line_amounts($item, $cart);
    if ($base > $subtotal) {
        $html = wc_price($base);
    }
    if (!empty($group) && array_key_last($group) === $key) {
        $group_base = $group_subtotal = 0;
        foreach ($group as $member) {
            [$base, $subtotal] = mitkin_looks_checkout_line_amounts($member, $cart);
            $group_base += $base;
            $group_subtotal += $subtotal;
        }
        $html .= '<span class="ml-checkout-look-subtotal">Стоимость образа '
            . ($group_base > $group_subtotal ? '<del>' . wc_price($group_base) . '</del> ' : '')
            . '<strong>' . wc_price($group_subtotal) . '</strong></span>';
    }
    return $html;
}

function mitkin_looks_checkout_discount($cart) {
    $discount = 0;
    foreach (mitkin_looks_cart_groups($cart) as $group) {
        foreach ($group as $item) {
            [$base, $subtotal] = mitkin_looks_checkout_line_amounts($item, $cart);
            $discount += $base - $subtotal;
        }
    }
    return round($discount, wc_get_price_decimals());
}

function mitkin_looks_checkout_cart_subtotal($html, $compound, $cart) {
    $discount = $compound ? 0 : mitkin_looks_checkout_discount($cart);
    if ($discount <= 0) {
        return $html;
    }
    $subtotal = $cart->get_subtotal() + ($cart->display_prices_including_tax() ? $cart->get_subtotal_tax() : 0);
    return str_replace(wc_price($subtotal), wc_price($subtotal + $discount), $html);
}

function mitkin_looks_checkout_discount_row() {
    $discount = mitkin_looks_checkout_discount(WC()->cart);
    if ($discount > 0) {
        echo '<tr class="ml-checkout-look-discount"><th scope="row">Скидка за готовый образ</th><td>−'
            . wp_kses_post(wc_price($discount)) . '</td></tr>';
    }
}
