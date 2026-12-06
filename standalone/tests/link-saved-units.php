<?php
declare(strict_types=1);
require_once __DIR__.'/../public/curriculum_map_lib.php';
function expect_link(bool $ok, string $message): void {
    if (!$ok) throw new RuntimeException($message);
}
$id = str_repeat('a', 32);
$guide = ['topic'=>'Telling a Story Through Movement', 'subject'=>'Dance', 'year'=>7];
$map = cm_clean_map(['years'=>[
    ['label'=>'Year 7','blocks'=>[['topics'=>[['id'=>'tile0007','title'=>$guide['topic'],'savedGuideId'=>$id]]],['topics'=>[]]]],
    ['label'=>'Year 8','blocks'=>[['topics'=>[]]]],
    ['label'=>'Year 9','blocks'=>[['topics'=>[['id'=>'tile0009','title'=>'Existing Dance Unit']]]]],
]]);
$find = static fn($key)=>$key === $id ? $guide : null;
$none = static fn()=>null;
expect_link(cm_has_saved_guide_links($map), 'A validated link survives normalisation.');
expect_link($map['years'][0]['blocks'][0]['topics'][0]['savedGuideId'] === $id, 'Original saved plan ID is preserved.');
expect_link(!isset($map['years'][2]['blocks'][0]['topics'][0]['savedGuideId']), 'Unrelated units are unchanged.');
expect_link(cm_check_saved_guide_links($map, [], 'Dance', $find) === '', 'Own matching saved plan accepted.');
expect_link(cm_check_saved_guide_links($map, [], 'Dance', $none) !== '', 'An unavailable or other-account plan is rejected.');
expect_link(cm_check_saved_guide_links($map, [], 'Drama', $find) !== '', 'Another subject is rejected.');
expect_link(cm_check_saved_guide_links($map, $map, 'Dance', $none) === '', 'Unchanged link survives an overview edit by another staff account.');
$bad = $map;
$bad['years'][0]['label']='Year 8';
expect_link(cm_check_saved_guide_links($bad, $map, 'Dance', $find) !== '', 'Cross-year placement is rejected.');
$bad = $map;
$bad['years'][0]['blocks'][1]['topics'][] = ['id'=>'duplicate','title'=>'Duplicate','savedGuideId'=>$id];
expect_link(cm_check_saved_guide_links($bad, $map, 'Dance', $find) !== '', 'The same saved plan cannot be added twice.');
expect_link(!cm_has_saved_guide_links(cm_clean_map(['years'=>[['label'=>'Year 7','blocks'=>[['topics'=>[['title'=>'Bad ID','savedGuideId'=>'invalid']]]]]]])), 'Malformed IDs are not stored.');
expect_link(!cm_saved_guide_matches($guide + ['mapRef'=>['topic_id'=>'other']], 'Dance', 7), 'Only standalone plans are offered.');
echo "Saved-unit links, duplicate protection, access and year checks passed.\n";
