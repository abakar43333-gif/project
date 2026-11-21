import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = 'https://oyovashlvzlgxqimhyls.supabase.co';
const supabaseKey = 'sb_publishable_HgmhCNbsRDn-rDX0baszPQ_cbXYwuiA';

export const supabase = createClient(supabaseUrl, supabaseKey);
