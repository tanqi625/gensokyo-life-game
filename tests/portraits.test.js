import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sources from '../src/portraits/sources.json' with {type:'json'}
import {cast} from '../src/atlas.js'
import {portraitFrame} from '../src/portraitFrames.js'

test('all characters have a portrait source',()=>{
  assert.deepEqual(Object.keys(sources).sort(),cast.map(([name])=>name).sort())
})

test('full-length portraits have individual framing, busts keep their original size',()=>{
  for(const name of Object.keys(sources)){
    const png=readFileSync(new URL('../src/portraits/'+name+'.png',import.meta.url))
    // In this edition the shortest full-length canvas is 950px and tallest bust 875px.
    const full=png.readUInt32BE(20)>=950
    const style=portraitFrame(name)
    assert.equal(Boolean(style),full,name)
    if(full)assert.ok(parseFloat(style.height)>100,name)
  }
})
