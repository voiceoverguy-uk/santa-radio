import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultScene,previewCycleBlocker} from '../src/lib/overlayPlayout.js';
test('Now Playing push ignores unrelated all-item selections, full take explains the source',()=>{
 const scene=defaultScene();scene.playout={promos:{selectedId:'all-promotions'}};
 assert.equal(previewCycleBlocker(scene,'nowplaying'),undefined);
 assert.equal(previewCycleBlocker(scene), 'promos');
 scene.layers.promos=false;assert.equal(previewCycleBlocker(scene),undefined);
});
test('a source cannot directly push its own preview cycle',()=>{
 for(const [key,id] of [['adverts','all-adverts'],['promos','all-promotions'],['activities','all-activities']]){
 const scene=defaultScene();scene.playout={[key]:{selectedId:id}};
 assert.equal(previewCycleBlocker(scene,key),key);
 assert.equal(previewCycleBlocker(scene,'subscribe'),undefined);
 }
});
