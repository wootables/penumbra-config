<?php
// Emits the registry's CSS and the theme list, from the live themes_config.php (read only).
error_reporting(E_ALL);
$src = $argv[1];
$out = $argv[2];
require $src;
ob_start();
penumbra_emit_theme_css();
$css = ob_get_clean();
file_put_contents($out . '/theme_css.html', $css);
$list = array();
foreach (penumbra_build_js_payload() as $id => $e) {
    $list[] = array('id' => $id, 'label' => $e['label'], 'dark' => $e['isDark'], 'legacy' => !empty($e['legacy']), 'modern' => !empty($e['modern']));
}
file_put_contents($out . '/themes.json', json_encode($list, JSON_PRETTY_PRINT));
echo count($list), ' themes, ', strlen($css), " bytes of css\n";
