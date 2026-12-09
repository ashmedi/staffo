import { consentsParamsSchema, legalParamsSchema } from '../schemas';

describe('route params', () => {
  it.each(['worker', 'employer'])('accepts role %s', (role) => {
    expect(consentsParamsSchema.safeParse({ role }).success).toBe(true);
  });
  it.each([{}, { role: 'admin' }, { role: '' }, { role: ['worker'] }, { role: undefined }])(
    'rejects %j',
    (params) => {
      expect(consentsParamsSchema.safeParse(params).success).toBe(false);
    },
  );
  it('accepts only terms and privacy as legal docs', () => {
    expect(legalParamsSchema.safeParse({ doc: 'terms' }).success).toBe(true);
    expect(legalParamsSchema.safeParse({ doc: 'privacy' }).success).toBe(true);
    expect(legalParamsSchema.safeParse({ doc: 'other' }).success).toBe(false);
  });
});
