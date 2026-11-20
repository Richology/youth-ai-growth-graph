import { expect, test } from '@playwright/test';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { landscapeGeometry, terrainSite, terrainOccludes } from '../src/lib/landscape';
import type { GraphData } from '../src/lib/types';

const graph: GraphData=JSON.parse(readFileSync(new URL('../public/data/graph.json',import.meta.url),'utf8'));

test('terrain visibility keeps overhead nodes visible and blocks views through rock',()=>{
  const target=terrainSite('AI',0,[0,0,0]).add(new THREE.Vector3(0,.18,0));
  expect(terrainOccludes(target.clone().add(new THREE.Vector3(0,12,0)),target)).toBe(false);
  expect(terrainOccludes(new THREE.Vector3(target.x,-3,target.z),target)).toBe(true);
});

test('every node landing agrees with the rendered terrain triangles',()=>{
  const geometry=landscapeGeometry();
  const material=new THREE.MeshBasicMaterial();
  const terrain=new THREE.Mesh(geometry,material);
  terrain.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();
  try {
    for(const domain of graph.domains) {
      const members=graph.nodes.filter(node=>node.domain_id===domain.id);
      members.forEach((node,index)=>{
        const site=terrainSite(domain.id,index,node.terrain_position);
        ray.set(site.clone().add(new THREE.Vector3(0,20,0)),new THREE.Vector3(0,-1,0));
        const hit=ray.intersectObject(terrain,false)[0];
        expect(hit,`${node.id} needs solid terrain below its platform`).toBeDefined();
        expect(Math.abs(hit.point.y-site.y),`${node.id} landing must not float or sink`).toBeLessThan(.08);
      });
    }
  } finally {geometry.dispose();material.dispose();}
});

test('each domain occupies one mountain separated from the other three by sea',()=>{
  const geometry=landscapeGeometry();
  const vertices=geometry.getAttribute('position'),indices=geometry.getIndex()!;
  const parents=Int32Array.from({length:vertices.count},(_,i)=>i);
  const root=(i:number)=>{
    while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}
    return i;
  };
  for(let i=0;i<indices.count;i+=3){
    const dry=[indices.getX(i),indices.getX(i+1),indices.getX(i+2)].filter(v=>vertices.getY(v)>-.16);
    for(const v of dry) parents[root(v)]=root(dry[0]);
  }
  const domainIslands=new Set<number>();
  for(const domain of graph.domains){
    const islands=new Set<number>();
    graph.nodes.filter(n=>n.domain_id===domain.id).forEach((node,i)=>{
      const site=terrainSite(domain.id,i,node.terrain_position);
      let nearest=-1,minimum=Infinity;
      for(let v=0;v<vertices.count;v++){
        const distance=(vertices.getX(v)-site.x)**2+(vertices.getZ(v)-site.z)**2;
        if(distance<minimum){nearest=v;minimum=distance;}
      }
      expect(vertices.getY(nearest)).toBeGreaterThan(-.16);
      islands.add(root(nearest));
    });
    expect(islands.size,domain.id).toBe(1);
    domainIslands.add([...islands][0]);
  }
  expect(domainIslands.size).toBe(4);
  geometry.dispose();
});
