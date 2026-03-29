import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { getCrops } from '../services/api';
import { normalizeCrop } from '../utils/normalizers';

export const useCrops = (params: any = {}) => {
  return useQuery({
    queryKey: ['crops', params],
    queryFn: async () => {
      const res = await getCrops(params);
      if (!res.success) throw new Error(res.message || 'Failed to fetch crops');
      return res.data.map(normalizeCrop);
    },
  });
};

export const useInfiniteCrops = (params: any = {}) => {
  return useInfiniteQuery({
    queryKey: ['crops', 'infinite', params],
    queryFn: async ({ pageParam = 0 }) => {
      const res = await getCrops({ ...params, skip: pageParam, limit: 10 });
      if (!res.success) throw new Error(res.message || 'Failed to fetch crops');
      return {
        data: res.data.map(normalizeCrop),
        nextSkip: pageParam + 10,
        total: res.pagination?.total || 0,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      return lastPage.data.length === 10 ? lastPage.nextSkip : undefined;
    },
  });
};
