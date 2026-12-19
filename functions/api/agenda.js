import {serve} from '../../scripts/publication.mjs'

export const onRequestGet = ({env}) => serve(env,'agenda')
