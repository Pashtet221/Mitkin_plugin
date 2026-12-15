<?php
defined('ABSPATH') || exit;

add_filter('gettext_woodmart', static function ($translated, $original) {
    if (did_action('wp') && is_product() && strcasecmp(trim($original), 'Frequently bought together') === 0) {
        return 'Соберите готовый образ';
    }
    return $translated;
}, 10, 2);

add_action('add_meta_boxes_product', static function () {
    add_meta_box('mitkin_product_look', 'Готовый образ для страницы товара', 'mitkin_looks_product_admin_box', 'product', 'side');
});

function mitkin_looks_product_admin_box($post) {
    wp_nonce_field('mitkin_save_product_look', 'mitkin_product_look_nonce');
    $selected = absint(get_post_meta($post->ID, '_mitkin_product_look', true));
    $looks = get_posts([
        'post_type' => 'mitkin_look', 'post_status' => 'publish', 'numberposts' => -1,
        'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC'],
    ]);
    ?>
    <p><label for="mitkin-product-look">Образ для шорткода [mitkin_product_look]</label></p>
    <select name="mitkin_product_look" id="mitkin-product-look" class="widefat">
        <option value="0">Не показывать блок</option>
        <?php foreach ($looks as $look) :
            $config = mitkin_looks_config($look->ID);
            if (!isset($config[$post->ID]) || count($config) < 2) {
                continue;
            }
            ?>
            <option value="<?php echo esc_attr($look->ID); ?>" <?php selected($selected, $look->ID); ?>><?php echo esc_html(get_the_title($look)); ?></option>
        <?php endforeach; ?>
    </select>
    <p>Здесь доступны опубликованные образы, в которые входит этот товар. Состав и вариации задаются в разделе «WooCommerce → Готовые образы».</p>
    <?php
}

add_action('save_post_product', static function ($post_id) {
    $nonce = $_POST['mitkin_product_look_nonce'] ?? '';
    if (!is_string($nonce) || !wp_verify_nonce(wp_unslash($nonce), 'mitkin_save_product_look')
        || wp_is_post_autosave($post_id) || wp_is_post_revision($post_id) || !current_user_can('edit_post', $post_id)) {
        return;
    }

    $value = $_POST['mitkin_product_look'] ?? '';
    if (!is_string($value) || !ctype_digit($value)) {
        return;
    }
    $look_id = absint($value);
    if (!$look_id) {
        delete_post_meta($post_id, '_mitkin_product_look');
        return;
    }
    $config = mitkin_looks_config($look_id);
    if (isset($config[$post_id]) && count($config) >= 2) {
        update_post_meta($post_id, '_mitkin_product_look', $look_id);
    }
});

add_shortcode('mitkin_product_look', static function ($attributes) {
    $attributes = shortcode_atts(['size_chart_url' => ''], $attributes, 'mitkin_product_look');
    $product_id = is_product() ? get_queried_object_id() : get_the_ID();
    if (get_post_type($product_id) !== 'product') {
        return '';
    }
    $look_id = absint(get_post_meta($product_id, '_mitkin_product_look', true));
    if (!$look_id) {
        return '';
    }
    $config = mitkin_looks_config($look_id);
    if (!isset($config[$product_id])) {
        return '';
    }

    [$rows, $base, $sale, $complete] = mitkin_looks_get_display_data($look_id);
    if (count($rows) < 2 || !array_filter(array_column($rows, 1))) {
        return '';
    }

    $look = get_post($look_id);
    $dialog = wp_unique_id('mitkin-product-look-');
    wp_enqueue_script('mitkin-looks');
    ob_start();
    ?>
    <section class="ml-looks ml-product-look" <?php mitkin_looks_store_attributes(); ?>>
        <article class="ml-card ml-product-look-card">
            <header class="ml-product-look-intro">
                <h2>Соберите готовый образ</h2>
                <?php if ($complete) : ?><p>Готовый комплект в стиле MITKIN со скидкой 7%</p><?php endif; ?>
            </header>
            <ul class="ml-product-look-items">
                <?php foreach ($rows as [$product, $choices]) : ?>
                    <li>
                        <?php echo $product->get_image('woocommerce_single'); ?>
                        <strong><?php echo esc_html($product->get_name()); ?></strong>
                        <span><?php echo $choices ? wp_kses_post(wc_price(wc_get_price_to_display($choices[0]))) : 'Нет в наличии'; ?></span>
                    </li>
                <?php endforeach; ?>
            </ul>
            <div class="ml-product-look-summary">
                <?php if ($complete) : ?>
                    <div class="ml-product-look-saving"><del><?php echo wp_kses_post(wc_price($base)); ?></del><span>−7%</span></div>
                <?php endif; ?>
                <strong class="ml-product-look-price"><?php echo wp_kses_post(wc_price($complete ? $sale : $base)); ?></strong>
                <button class="ml-button ml-open" type="button" aria-haspopup="dialog" aria-controls="<?php echo esc_attr($dialog); ?>">Собрать образ <span class="ml-product-look-symbol" aria-hidden="true">→</span></button>
            </div>
            <?php mitkin_looks_render_dialog($look, $rows, $complete, $dialog, esc_url($attributes['size_chart_url'])); ?>
        </article>
    </section>
    <?php
    return ob_get_clean();
});
