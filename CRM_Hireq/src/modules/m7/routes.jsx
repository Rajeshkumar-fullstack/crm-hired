import { Route } from 'react-router-dom';
import Allow from '../../shared/components/Allow';
import Clients from './pages/Clients';
import { Queue, Detail } from './pages/Hiring';
export const m7Routes = { staff: [...['interviews', 'offers', 'onboarding'].map(kind => <Route key={kind} element={<Allow any={kind === 'offers' ? ['offers.read', 'offers.create'] : [`${kind}.read`]}/>}>
        <Route path={`/m7/${kind}`} element={<Queue kind={kind}/>}/>
        <Route path={`/m7/${kind}/:id`} element={<Detail kind={kind}/>}/>
        <Route path={`/m7/${kind}/:id/edit`} element={<Allow any={[`${kind}.update`, ...(kind === 'offers' ? ['offers.create', 'offers.approve'] : kind === 'interviews' ? ['interviews.approve'] : [])]}/>}>
        <Route index element={<Detail kind={kind} edit/>}/>
        </Route>
        </Route>), <Route key="clients" element={<Allow perm="users.read"/>}>
        <Route path="/m7/clients" element={<Clients />}/>
        </Route>] };
