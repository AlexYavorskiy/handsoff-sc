'use strict';
// A single local worker owns the model. No partial transcript is ever an instruction.
function recognizerWorker() {
  let api, model, language;
  const bytes = () => new Uint8Array(api.memory.buffer);
  function put(b) {
    const ptr=api.tinyasr_alloc(b.byteLength);
    bytes().set(b,ptr);
    return ptr;
  }
  function textAt(ptr) {
    const buf=bytes(), end=buf.indexOf(0,ptr);
    if(end<0) throw Error('TinyASR: malformed output');
    return new TextDecoder().decode(buf.subarray(ptr,end));
  }
  async function unpack(gzip) {
    const stream=new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function load({engine,ru,vad,lang='ru'}) {
    language=lang;
    const result=await WebAssembly.instantiate(engine,{env:{now:()=>performance.now()/1000}});
    api=result.instance.exports;
    if(api.tinyasr_version()!==10)throw Error('TinyASR: версия модели');
    const weights=await unpack(ru),detector=await unpack(vad);
    const w=put(weights),v=put(detector),err=put(new Uint8Array(512));
    try {
      model=api.tinyasr_load(w,weights.length,v,detector.length,err,512);
      if(!model)throw Error(textAt(err));
    } finally {
      api.tinyasr_dealloc(w,weights.length);
      api.tinyasr_dealloc(v,detector.length);
      api.tinyasr_dealloc(err,512);
    }
  }
  function transcribe(buffer) {
    const audio=new Int16Array(buffer);
    if(!model||audio.length>96000)throw Error('TinyASR: формат аудио');
    const floats=Float32Array.from(audio,s=>s/32768);
    const lang=put(new TextEncoder().encode(language+'\0')),err=put(new Uint8Array(512));
    const input=put(new Uint8Array(floats.buffer));
    let file=0;
    try {
      file=api.tinyasr_file_new(model,lang,1,err,512);
      if(!file)throw Error(textAt(err));
      const words=[];
      function drain() {
        let p;
        while((p=api.tinyasr_file_next(file))) {
          for(const word of JSON.parse(textAt(p)))words.push(word.text);
        }
      }
      api.tinyasr_file_push(file,input,floats.length);
      drain();
      api.tinyasr_file_finish(file);
      drain();
      return words.join(' ').trim();
    } finally {
      if(file)api.tinyasr_file_free(file);
      api.tinyasr_dealloc(input,floats.byteLength);
      api.tinyasr_dealloc(lang,language.length+1);api.tinyasr_dealloc(err,512);
    }
  }
  self.onmessage=async({data})=>{
    try {
      if(data.engine){await load(data);self.postMessage({ready:true});}
      else self.postMessage({ticket:data.ticket,text:transcribe(data.audio)});
    } catch(e) {self.postMessage({error:String(e.message||e)});}
  };
}
if(typeof module!=='undefined')module.exports=recognizerWorker;
