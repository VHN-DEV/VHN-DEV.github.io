#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Query locally extracted source declarations; results are not runtime proofs."""
import argparse
import json
from pathlib import Path


def query(root, *, asset=None, template=None, declaration=None, layer='base'):
    if declaration:
        report = json.loads((root/'battle-declarations.json').read_text(encoding='utf-8'))
        return dict(source=report['source'],limitations=report['limitations'],
                    matches=[t for t in report['types'] if declaration.casefold() in t['name'].casefold()])
    source = root/'prefabs'
    index = json.loads((source/'index.json').read_text(encoding='utf-8'))
    if template:
        matches = []
        for bundle in index['bundles']:
            if bundle['relativePath'] != 'config/buff_template_holder.ab' or bundle['layer'] != layer:
                continue
            report = json.loads((source/bundle['report']).read_text(encoding='utf-8'))
            for obj in report['objects']:
                for item in obj['data'].get('_templates', []):
                    if item['templateKey'] == template:
                        matches.append(dict(bundle=bundle['relativePath'],sha256=bundle['sha256'],
                                            file=obj['file'],pathId=obj['pathId'],template=item))
        return dict(layer=layer,matches=matches)
    matches = [(b,a) for b in index['bundles'] if b['layer']==layer for a in b['assets']
               if asset.casefold() in a['path'].casefold()]
    exact = [(b,a) for b,a in matches if a['path']==asset]
    if exact:
        matches = exact
    if len(matches) != 1:
        return dict(status='ambiguous' if matches else 'not-found',layer=layer,
                    candidates=[dict(bundle=b['relativePath'],asset=a['path']) for b,a in matches])
    bundle, chosen = matches[0]
    report = json.loads((source/bundle['report']).read_text(encoding='utf-8'))
    file = chosen['file']
    by_id = {o['pathId']:o for o in report['objects'] if o['file']==file}
    transform_by_go = {o['data']['m_GameObject']['m_PathID']:o for o in by_id.values()
                       if o['kind']=='Transform'}
    ref = chosen['asset']
    if ref['m_FileID'] != 0:
        return dict(status='external-root',asset=chosen,bundle=bundle)
    visited, pending, external_children = set(), [ref['m_PathID']], []
    while pending:
        go = pending.pop()
        if go in visited:
            continue
        visited.add(go)
        transform = transform_by_go.get(go)
        if transform:
            for child in transform['data'].get('m_Children', []):
                item = by_id.get(child['m_PathID']) if child['m_FileID']==0 else None
                if item:
                    pending.append(item['data']['m_GameObject']['m_PathID'])
                else:
                    external_children.append(child)
    components = []
    for obj in by_id.values():
        owner = obj['data'].get('m_GameObject',{}).get('m_PathID')
        if obj['kind']=='MonoBehaviour' and owner in visited:
            components.append(dict(obj,ownerName=by_id.get(owner,{}).get('data',{}).get('m_Name')))
    return dict(status='observed',layer=layer,bundle=bundle['relativePath'],sha256=bundle['sha256'],
                sourceReport=bundle['report'],asset=chosen,components=components,
                externalChildren=external_children,
                limitations=['File-local prefab hierarchy only; external component references remain unresolved here.',
                             'Serialized values do not prove runtime dispatch, timing or active bundle selection.'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path('.cache/rea-arknights'))
    parser.add_argument('--layer',choices=['base','update'],default='base')
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--asset')
    group.add_argument('--template')
    group.add_argument('--declaration')
    parser.add_argument('--out',type=Path)
    args = parser.parse_args()
    result = query(args.root,asset=args.asset,template=args.template,
                   declaration=args.declaration,layer=args.layer)
    text = json.dumps(result,ensure_ascii=True,indent=2)+'\n'
    if args.out:
        args.out.parent.mkdir(parents=True,exist_ok=True)
        args.out.write_text(text,encoding='utf-8')
    else:
        print(text,end='')
