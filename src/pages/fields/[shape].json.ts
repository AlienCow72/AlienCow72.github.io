import type { InferGetStaticPropsType } from 'astro';
import { createSignalShape } from '../../lib/signal-shapes';

export function getStaticPaths() {
  return (['code', 'mark', 'vinyl'] as const).map((shape) => ({
    params: { shape },
    props: { shape },
  }));
}

export function GET({
  props,
}: {
  props: InferGetStaticPropsType<typeof getStaticPaths>;
}) {
  return Response.json(createSignalShape(props.shape));
}
