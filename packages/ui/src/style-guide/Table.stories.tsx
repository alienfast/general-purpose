import DeleteIcon from '@mui/icons-material/Delete'
import FilterListIcon from '@mui/icons-material/FilterList'
import FirstPageIcon from '@mui/icons-material/FirstPage'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowLeft from '@mui/icons-material/KeyboardArrowLeft'
import KeyboardArrowRight from '@mui/icons-material/KeyboardArrowRight'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import LastPageIcon from '@mui/icons-material/LastPage'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import Collapse from '@mui/material/Collapse'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Switch from '@mui/material/Switch'
import { styled, useTheme } from '@mui/material/styles'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell, { tableCellClasses } from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TablePagination from '@mui/material/TablePagination'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import { visuallyHidden } from '@mui/utils'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import * as React from 'react'
import { H6, Span, Subtitle1 } from '../typo/index.tsx'

// Styled components for Customization section
const StyledTableCell = styled(TableCell)(({ theme }) => ({
  [`&.${tableCellClasses.head}`]: {
    backgroundColor: theme.palette.common.black,
    color: theme.palette.common.white,
  },
  [`&.${tableCellClasses.body}`]: { fontSize: 14 },
}))

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  '&:last-child td, &:last-child th': { border: 0 },
  '&:nth-of-type(odd)': { backgroundColor: theme.palette.action.hover },
}))

const meta = {
  component: Table,
  title: 'style-guide/Table',
} satisfies Meta<typeof Table>

export default meta
type Story = StoryObj<typeof meta>

// Helper functions
function createBasicData(
  name: string,
  calories: number,
  fat: number,
  carbs: number,
  protein: number,
) {
  return { calories, carbs, fat, name, protein }
}

const basicRows = [
  createBasicData('Frozen yoghurt', 159, 6.0, 24, 4.0),
  createBasicData('Ice cream sandwich', 237, 9.0, 37, 4.3),
  createBasicData('Eclair', 262, 16.0, 24, 6.0),
  createBasicData('Cupcake', 305, 3.7, 67, 4.3),
  createBasicData('Gingerbread', 356, 16.0, 49, 3.9),
]

// Enhanced table types and helpers
interface EnhancedData {
  id: number
  calories: number
  carbs: number
  fat: number
  name: string
  protein: number
}

function createEnhancedData(
  id: number,
  name: string,
  calories: number,
  fat: number,
  carbs: number,
  protein: number,
): EnhancedData {
  return { calories, carbs, fat, id, name, protein }
}

const enhancedRows = [
  createEnhancedData(1, 'Cupcake', 305, 3.7, 67, 4.3),
  createEnhancedData(2, 'Donut', 452, 25.0, 51, 4.9),
  createEnhancedData(3, 'Eclair', 262, 16.0, 24, 6.0),
  createEnhancedData(4, 'Frozen yoghurt', 159, 6.0, 24, 4.0),
  createEnhancedData(5, 'Gingerbread', 356, 16.0, 49, 3.9),
  createEnhancedData(6, 'Honeycomb', 408, 3.2, 87, 6.5),
  createEnhancedData(7, 'Ice cream sandwich', 237, 9.0, 37, 4.3),
  createEnhancedData(8, 'Jelly Bean', 375, 0.0, 94, 0.0),
  createEnhancedData(9, 'KitKat', 518, 26.0, 65, 7.0),
  createEnhancedData(10, 'Lollipop', 392, 0.2, 98, 0.0),
  createEnhancedData(11, 'Marshmallow', 318, 0, 81, 2.0),
  createEnhancedData(12, 'Nougat', 360, 19.0, 9, 37.0),
  createEnhancedData(13, 'Oreo', 437, 18.0, 63, 4.0),
]

function descendingComparator<T>(a: T, b: T, orderBy: keyof T) {
  if (b[orderBy] < a[orderBy]) {
    return -1
  }
  if (b[orderBy] > a[orderBy]) {
    return 1
  }
  return 0
}

type Order = 'asc' | 'desc'

function getComparator(
  order: Order,
  orderBy: keyof EnhancedData,
): (a: EnhancedData, b: EnhancedData) => number {
  return order === 'desc'
    ? (a, b) => descendingComparator(a, b, orderBy)
    : (a, b) => -descendingComparator(a, b, orderBy)
}

function stableSort<T>(array: readonly T[], comparator: (a: T, b: T) => number) {
  const stabilizedThis = array.map((el, index) => [el, index] as [T, number])
  stabilizedThis.sort((a, b) => {
    const order = comparator(a[0], b[0])
    if (order !== 0) {
      return order
    }
    return a[1] - b[1]
  })
  return stabilizedThis.map((el) => el[0])
}

interface HeadCell {
  disablePadding: boolean
  id: keyof EnhancedData
  label: string
  numeric: boolean
}

const headCells: readonly HeadCell[] = [
  { disablePadding: true, id: 'name', label: 'Dessert (100g serving)', numeric: false },
  { disablePadding: false, id: 'calories', label: 'Calories', numeric: true },
  { disablePadding: false, id: 'fat', label: 'Fat (g)', numeric: true },
  { disablePadding: false, id: 'carbs', label: 'Carbs (g)', numeric: true },
  { disablePadding: false, id: 'protein', label: 'Protein (g)', numeric: true },
]

interface EnhancedTableProps {
  numSelected: number
  onRequestSort: (event: React.MouseEvent<unknown>, property: keyof EnhancedData) => void
  onSelectAllClick: (event: React.ChangeEvent<HTMLInputElement>) => void
  order: Order
  orderBy: string
  rowCount: number
}

function EnhancedTableHead(props: EnhancedTableProps) {
  const { onSelectAllClick, order, orderBy, numSelected, rowCount, onRequestSort } = props
  const createSortHandler =
    (property: keyof EnhancedData) => (event: React.MouseEvent<unknown>) => {
      onRequestSort(event, property)
    }

  return (
    <TableHead>
      <TableRow>
        <TableCell padding="checkbox">
          <Checkbox
            color="primary"
            indeterminate={numSelected > 0 && numSelected < rowCount}
            checked={rowCount > 0 && numSelected === rowCount}
            onChange={onSelectAllClick}
            slotProps={{ input: { 'aria-label': 'select all desserts' } }}
          />
        </TableCell>
        {headCells.map((headCell) => (
          <TableCell
            key={headCell.id}
            align={headCell.numeric ? 'right' : 'left'}
            padding={headCell.disablePadding ? 'none' : 'normal'}
            sortDirection={orderBy === headCell.id ? order : false}
          >
            <TableSortLabel
              active={orderBy === headCell.id}
              direction={orderBy === headCell.id ? order : 'asc'}
              onClick={createSortHandler(headCell.id)}
            >
              {headCell.label}
              {orderBy === headCell.id ? (
                <Span sx={visuallyHidden}>
                  {order === 'desc' ? 'sorted descending' : 'sorted ascending'}
                </Span>
              ) : null}
            </TableSortLabel>
          </TableCell>
        ))}
      </TableRow>
    </TableHead>
  )
}

interface EnhancedTableToolbarProps {
  numSelected: number
}

function EnhancedTableToolbar(props: EnhancedTableToolbarProps) {
  const { numSelected } = props

  return (
    <Toolbar
      sx={{
        pl: { sm: 2 },
        pr: { sm: 1, xs: 1 },
        ...(numSelected > 0 && {
          bgcolor: (theme) =>
            theme.alpha(theme.palette.primary.main, theme.palette.action.activatedOpacity),
        }),
      }}
    >
      {numSelected > 0 ? (
        <Subtitle1 sx={{ flex: '1 1 100%' }} color="inherit" component="div">
          {numSelected} selected
        </Subtitle1>
      ) : (
        <H6 sx={{ flex: '1 1 100%' }} id="tableTitle" component="div">
          Nutrition
        </H6>
      )}
      {numSelected > 0 ? (
        <Tooltip title="Delete">
          <IconButton>
            <DeleteIcon fontSize="large" />
          </IconButton>
        </Tooltip>
      ) : (
        <Tooltip title="Filter list">
          <IconButton>
            <FilterListIcon fontSize="large" />
          </IconButton>
        </Tooltip>
      )}
    </Toolbar>
  )
}

// Collapsible table helpers
function createCollapsibleData(
  name: string,
  calories: number,
  fat: number,
  carbs: number,
  protein: number,
  price: number,
) {
  return {
    calories,
    carbs,
    fat,
    history: [
      { amount: 3, customerId: '11091700', date: '2020-01-05' },
      { amount: 1, customerId: 'Anonymous', date: '2020-01-02' },
    ],
    name,
    price,
    protein,
  }
}

const collapsibleRows = [
  createCollapsibleData('Frozen yoghurt', 159, 6.0, 24, 4.0, 3.99),
  createCollapsibleData('Ice cream sandwich', 237, 9.0, 37, 4.3, 4.99),
  createCollapsibleData('Eclair', 262, 16.0, 24, 6.0, 3.79),
  createCollapsibleData('Cupcake', 305, 3.7, 67, 4.3, 2.5),
  createCollapsibleData('Gingerbread', 356, 16.0, 49, 3.9, 1.5),
]

function CollapsibleRow(props: { row: ReturnType<typeof createCollapsibleData> }) {
  const { row } = props
  const [open, setOpen] = React.useState(false)

  return (
    <React.Fragment>
      <TableRow sx={{ '& > *': { borderBottom: 'unset' } }}>
        <TableCell>
          <IconButton aria-label="expand row" size="small" onClick={() => setOpen(!open)}>
            {open ? (
              <KeyboardArrowUpIcon fontSize="large" />
            ) : (
              <KeyboardArrowDownIcon fontSize="large" />
            )}
          </IconButton>
        </TableCell>
        <TableCell component="th" scope="row">
          {row.name}
        </TableCell>
        <TableCell align="right">{row.calories}</TableCell>
        <TableCell align="right">{row.fat}</TableCell>
        <TableCell align="right">{row.carbs}</TableCell>
        <TableCell align="right">{row.protein}</TableCell>
      </TableRow>
      <TableRow>
        <TableCell sx={{ pb: 0, pt: 0 }} colSpan={6}>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <Box sx={{ m: 1 }}>
              <H6 gutterBottom component="div">
                History
              </H6>
              <Table size="small" aria-label="purchases">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Customer</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell align="right">Total price ($)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {row.history.map((historyRow) => (
                    <TableRow key={historyRow.date}>
                      <TableCell component="th" scope="row">
                        {historyRow.date}
                      </TableCell>
                      <TableCell>{historyRow.customerId}</TableCell>
                      <TableCell align="right">{historyRow.amount}</TableCell>
                      <TableCell align="right">
                        {Math.round(historyRow.amount * row.price * 100) / 100}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </React.Fragment>
  )
}

// Spanning table helpers
const TAX_RATE = 0.07

function ccyFormat(num: number) {
  return `${num.toFixed(2)}`
}

function priceRow(qty: number, unit: number) {
  return qty * unit
}

function createSpanningRow(desc: string, qty: number, unit: number) {
  const price = priceRow(qty, unit)
  return { desc, price, qty, unit }
}

interface SpanningRow {
  desc: string
  qty: number
  unit: number
  price: number
}

function subtotal(items: readonly SpanningRow[]) {
  return items.map(({ price }) => price).reduce((sum, i) => sum + i, 0)
}

const spanningRows = [
  createSpanningRow('Paperclips (Box)', 100, 1.15),
  createSpanningRow('Paper (Case)', 10, 45.99),
  createSpanningRow('Waste Basket', 2, 17.99),
]

const invoiceSubtotal = subtotal(spanningRows)
const invoiceTaxes = TAX_RATE * invoiceSubtotal
const invoiceTotal = invoiceTaxes + invoiceSubtotal

// Custom pagination actions
interface TablePaginationActionsProps {
  count: number
  page: number
  rowsPerPage: number
  onPageChange: (event: React.MouseEvent<HTMLButtonElement>, newPage: number) => void
}

function TablePaginationActions(props: TablePaginationActionsProps) {
  const theme = useTheme()
  const { count, page, rowsPerPage, onPageChange } = props

  const handleFirstPageButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onPageChange(event, 0)
  }

  const handleBackButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onPageChange(event, page - 1)
  }

  const handleNextButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onPageChange(event, page + 1)
  }

  const handleLastPageButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onPageChange(event, Math.max(0, Math.ceil(count / rowsPerPage) - 1))
  }

  return (
    <Box sx={{ flexShrink: 0, ml: 2.5 }}>
      <IconButton
        onClick={handleFirstPageButtonClick}
        disabled={page === 0}
        aria-label="first page"
      >
        {theme.direction === 'rtl' ? (
          <LastPageIcon fontSize="large" />
        ) : (
          <FirstPageIcon fontSize="large" />
        )}
      </IconButton>
      <IconButton onClick={handleBackButtonClick} disabled={page === 0} aria-label="previous page">
        {theme.direction === 'rtl' ? (
          <KeyboardArrowRight fontSize="large" />
        ) : (
          <KeyboardArrowLeft fontSize="large" />
        )}
      </IconButton>
      <IconButton
        onClick={handleNextButtonClick}
        disabled={page >= Math.ceil(count / rowsPerPage) - 1}
        aria-label="next page"
      >
        {theme.direction === 'rtl' ? (
          <KeyboardArrowLeft fontSize="large" />
        ) : (
          <KeyboardArrowRight fontSize="large" />
        )}
      </IconButton>
      <IconButton
        onClick={handleLastPageButtonClick}
        disabled={page >= Math.ceil(count / rowsPerPage) - 1}
        aria-label="last page"
      >
        {theme.direction === 'rtl' ? (
          <FirstPageIcon fontSize="large" />
        ) : (
          <LastPageIcon fontSize="large" />
        )}
      </IconButton>
    </Box>
  )
}

function createPaginationData(name: string, calories: number, fat: number) {
  return { calories, fat, name }
}

const paginationRows = [
  createPaginationData('Cupcake', 305, 3.7),
  createPaginationData('Donut', 452, 25.0),
  createPaginationData('Eclair', 262, 16.0),
  createPaginationData('Frozen yoghurt', 159, 6.0),
  createPaginationData('Gingerbread', 356, 16.0),
  createPaginationData('Honeycomb', 408, 3.2),
  createPaginationData('Ice cream sandwich', 237, 9.0),
  createPaginationData('Jelly Bean', 375, 0.0),
  createPaginationData('KitKat', 518, 26.0),
  createPaginationData('Lollipop', 392, 0.2),
  createPaginationData('Marshmallow', 318, 0),
  createPaginationData('Nougat', 360, 19.0),
  createPaginationData('Oreo', 437, 18.0),
].sort((a, b) => (a.calories < b.calories ? -1 : 1))

// Sticky header helpers
interface StickyColumn {
  id: 'name' | 'code' | 'population' | 'size' | 'density'
  label: string
  minWidth?: number
  align?: 'right'
  format?: (value: number) => string
}

const stickyColumns: readonly StickyColumn[] = [
  { id: 'name', label: 'Name', minWidth: 170 },
  { id: 'code', label: 'ISO\u00a0Code', minWidth: 100 },
  {
    align: 'right',
    format: (value: number) => value.toLocaleString('en-US'),
    id: 'population',
    label: 'Population',
    minWidth: 170,
  },
  {
    align: 'right',
    format: (value: number) => value.toLocaleString('en-US'),
    id: 'size',
    label: 'Size\u00a0(km\u00b2)',
    minWidth: 170,
  },
  {
    align: 'right',
    format: (value: number) => value.toFixed(2),
    id: 'density',
    label: 'Density',
    minWidth: 170,
  },
]

interface StickyData {
  name: string
  code: string
  population: number
  size: number
  density: number
}

function createStickyData(
  name: string,
  code: string,
  population: number,
  size: number,
): StickyData {
  const density = population / size
  return { code, density, name, population, size }
}

const stickyRows = [
  createStickyData('India', 'IN', 1324171354, 3287263),
  createStickyData('China', 'CN', 1403500365, 9596961),
  createStickyData('Italy', 'IT', 60483973, 301340),
  createStickyData('United States', 'US', 327167434, 9833520),
  createStickyData('Canada', 'CA', 37602103, 9984670),
  createStickyData('Australia', 'AU', 25475400, 7692024),
  createStickyData('Germany', 'DE', 83019200, 357578),
  createStickyData('Ireland', 'IE', 4857000, 70273),
  createStickyData('Mexico', 'MX', 126577691, 1972550),
  createStickyData('Japan', 'JP', 126317000, 377973),
  createStickyData('France', 'FR', 67022000, 640679),
  createStickyData('United Kingdom', 'GB', 67545757, 242495),
  createStickyData('Russia', 'RU', 146793744, 17098246),
  createStickyData('Nigeria', 'NG', 200962417, 923768),
  createStickyData('Brazil', 'BR', 210147125, 8515767),
]

export const All: Story = {
  render: () => {
    // Enhanced table state
    const [order, setOrder] = React.useState<Order>('asc')
    const [orderBy, setOrderBy] = React.useState<keyof EnhancedData>('calories')
    const [selected, setSelected] = React.useState<readonly number[]>([])
    const [enhancedPage, setEnhancedPage] = React.useState(0)
    const [dense, setDense] = React.useState(false)
    const [enhancedRowsPerPage, setEnhancedRowsPerPage] = React.useState(5)

    // Custom pagination state
    const [paginationPage, setPaginationPage] = React.useState(0)
    const [paginationRowsPerPage, setPaginationRowsPerPage] = React.useState(5)

    // Sticky header state
    const [stickyPage, setStickyPage] = React.useState(0)
    const [stickyRowsPerPage, setStickyRowsPerPage] = React.useState(10)

    // Column grouping state
    const [groupingPage, setGroupingPage] = React.useState(0)
    const [groupingRowsPerPage, setGroupingRowsPerPage] = React.useState(10)

    // Enhanced table handlers
    const handleRequestSort = (_event: React.MouseEvent<unknown>, property: keyof EnhancedData) => {
      const isAsc = orderBy === property && order === 'asc'
      setOrder(isAsc ? 'desc' : 'asc')
      setOrderBy(property)
    }

    const handleSelectAllClick = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.checked) {
        const newSelected = enhancedRows.map((n) => n.id)
        setSelected(newSelected)
        return
      }
      setSelected([])
    }

    const handleClick = (_event: React.MouseEvent<unknown>, id: number) => {
      const selectedIndex = selected.indexOf(id)
      let newSelected: readonly number[] = []

      if (selectedIndex === -1) {
        newSelected = newSelected.concat(selected, id)
      } else if (selectedIndex === 0) {
        newSelected = newSelected.concat(selected.slice(1))
      } else if (selectedIndex === selected.length - 1) {
        newSelected = newSelected.concat(selected.slice(0, -1))
      } else if (selectedIndex > 0) {
        newSelected = newSelected.concat(
          selected.slice(0, selectedIndex),
          selected.slice(selectedIndex + 1),
        )
      }
      setSelected(newSelected)
    }

    const handleEnhancedChangePage = (_event: unknown, newPage: number) => {
      setEnhancedPage(newPage)
    }

    const handleEnhancedChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
      setEnhancedRowsPerPage(parseInt(event.target.value, 10))
      setEnhancedPage(0)
    }

    const handleChangeDense = (event: React.ChangeEvent<HTMLInputElement>) => {
      setDense(event.target.checked)
    }

    const isSelected = (id: number) => selected.indexOf(id) !== -1

    const emptyRows =
      enhancedPage > 0
        ? Math.max(0, (1 + enhancedPage) * enhancedRowsPerPage - enhancedRows.length)
        : 0

    const visibleRows = React.useMemo(
      () =>
        stableSort(enhancedRows, getComparator(order, orderBy)).slice(
          enhancedPage * enhancedRowsPerPage,
          enhancedPage * enhancedRowsPerPage + enhancedRowsPerPage,
        ),
      [order, orderBy, enhancedPage, enhancedRowsPerPage],
    )

    // Pagination handlers
    const paginationEmptyRows =
      paginationPage > 0
        ? Math.max(0, (1 + paginationPage) * paginationRowsPerPage - paginationRows.length)
        : 0

    const handlePaginationChangePage = (
      _event: React.MouseEvent<HTMLButtonElement> | null,
      newPage: number,
    ) => {
      setPaginationPage(newPage)
    }

    const handlePaginationChangeRowsPerPage = (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      setPaginationRowsPerPage(parseInt(event.target.value, 10))
      setPaginationPage(0)
    }

    // Sticky header handlers
    const handleStickyChangePage = (_event: unknown, newPage: number) => {
      setStickyPage(newPage)
    }

    const handleStickyChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
      setStickyRowsPerPage(+event.target.value)
      setStickyPage(0)
    }

    // Column grouping handlers
    const handleGroupingChangePage = (_event: unknown, newPage: number) => {
      setGroupingPage(newPage)
    }

    const handleGroupingChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
      setGroupingRowsPerPage(+event.target.value)
      setGroupingPage(0)
    }

    return (
      <div style={{ padding: '20px' }}>
        {/* Basic table */}
        <h2>Basic table</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="simple table">
            <TableHead>
              <TableRow>
                <TableCell>Dessert (100g serving)</TableCell>
                <TableCell align="right">Calories</TableCell>
                <TableCell align="right">Fat&nbsp;(g)</TableCell>
                <TableCell align="right">Carbs&nbsp;(g)</TableCell>
                <TableCell align="right">Protein&nbsp;(g)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {basicRows.map((row) => (
                <TableRow key={row.name} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                  <TableCell component="th" scope="row">
                    {row.name}
                  </TableCell>
                  <TableCell align="right">{row.calories}</TableCell>
                  <TableCell align="right">{row.fat}</TableCell>
                  <TableCell align="right">{row.carbs}</TableCell>
                  <TableCell align="right">{row.protein}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {/* Dense table */}
        <h2>Dense table</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} size="small" aria-label="a dense table">
            <TableHead>
              <TableRow>
                <TableCell>Dessert (100g serving)</TableCell>
                <TableCell align="right">Calories</TableCell>
                <TableCell align="right">Fat&nbsp;(g)</TableCell>
                <TableCell align="right">Carbs&nbsp;(g)</TableCell>
                <TableCell align="right">Protein&nbsp;(g)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {basicRows.map((row) => (
                <TableRow key={row.name} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                  <TableCell component="th" scope="row">
                    {row.name}
                  </TableCell>
                  <TableCell align="right">{row.calories}</TableCell>
                  <TableCell align="right">{row.fat}</TableCell>
                  <TableCell align="right">{row.carbs}</TableCell>
                  <TableCell align="right">{row.protein}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {/* Sorting & selecting */}
        <h2>Sorting &amp; selecting</h2>
        <Box sx={{ width: '100%' }}>
          <Paper sx={{ mb: 2, width: '100%' }}>
            <EnhancedTableToolbar numSelected={selected.length} />
            <TableContainer>
              <Table
                sx={{ minWidth: 750 }}
                aria-labelledby="tableTitle"
                size={dense ? 'small' : 'medium'}
              >
                <EnhancedTableHead
                  numSelected={selected.length}
                  order={order}
                  orderBy={orderBy}
                  onSelectAllClick={handleSelectAllClick}
                  onRequestSort={handleRequestSort}
                  rowCount={enhancedRows.length}
                />
                <TableBody>
                  {visibleRows.map((row, index) => {
                    const isItemSelected = isSelected(row.id)
                    const labelId = `enhanced-table-checkbox-${index}`

                    return (
                      <TableRow
                        hover
                        onClick={(event) => handleClick(event, row.id)}
                        role="checkbox"
                        aria-checked={isItemSelected}
                        tabIndex={-1}
                        key={row.id}
                        selected={isItemSelected}
                        sx={{ cursor: 'pointer' }}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            color="primary"
                            checked={isItemSelected}
                            slotProps={{ input: { 'aria-labelledby': labelId } }}
                          />
                        </TableCell>
                        <TableCell component="th" id={labelId} scope="row" padding="none">
                          {row.name}
                        </TableCell>
                        <TableCell align="right">{row.calories}</TableCell>
                        <TableCell align="right">{row.fat}</TableCell>
                        <TableCell align="right">{row.carbs}</TableCell>
                        <TableCell align="right">{row.protein}</TableCell>
                      </TableRow>
                    )
                  })}
                  {emptyRows > 0 && (
                    <TableRow style={{ height: (dense ? 33 : 53) * emptyRows }}>
                      <TableCell colSpan={6} />
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              rowsPerPageOptions={[5, 10, 25]}
              component="div"
              count={enhancedRows.length}
              rowsPerPage={enhancedRowsPerPage}
              page={enhancedPage}
              onPageChange={handleEnhancedChangePage}
              onRowsPerPageChange={handleEnhancedChangeRowsPerPage}
            />
          </Paper>
          <FormControlLabel
            control={<Switch checked={dense} onChange={handleChangeDense} />}
            label="Dense padding"
          />
        </Box>
        {/* Customization */}
        <h2>Customization</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 700 }} aria-label="customized table">
            <TableHead>
              <TableRow>
                <StyledTableCell>Dessert (100g serving)</StyledTableCell>
                <StyledTableCell align="right">Calories</StyledTableCell>
                <StyledTableCell align="right">Fat&nbsp;(g)</StyledTableCell>
                <StyledTableCell align="right">Carbs&nbsp;(g)</StyledTableCell>
                <StyledTableCell align="right">Protein&nbsp;(g)</StyledTableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {basicRows.map((row) => (
                <StyledTableRow key={row.name}>
                  <StyledTableCell component="th" scope="row">
                    {row.name}
                  </StyledTableCell>
                  <StyledTableCell align="right">{row.calories}</StyledTableCell>
                  <StyledTableCell align="right">{row.fat}</StyledTableCell>
                  <StyledTableCell align="right">{row.carbs}</StyledTableCell>
                  <StyledTableCell align="right">{row.protein}</StyledTableCell>
                </StyledTableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {/* Custom pagination actions */}
        <h2>Custom pagination actions</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 500 }} aria-label="custom pagination table">
            <TableBody>
              {(paginationRowsPerPage > 0
                ? paginationRows.slice(
                    paginationPage * paginationRowsPerPage,
                    paginationPage * paginationRowsPerPage + paginationRowsPerPage,
                  )
                : paginationRows
              ).map((row) => (
                <TableRow key={row.name}>
                  <TableCell component="th" scope="row">
                    {row.name}
                  </TableCell>
                  <TableCell style={{ width: 160 }} align="right">
                    {row.calories}
                  </TableCell>
                  <TableCell style={{ width: 160 }} align="right">
                    {row.fat}
                  </TableCell>
                </TableRow>
              ))}
              {paginationEmptyRows > 0 && (
                <TableRow style={{ height: 53 * paginationEmptyRows }}>
                  <TableCell colSpan={6} />
                </TableRow>
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TablePagination
                  rowsPerPageOptions={[5, 10, 25, { label: 'All', value: -1 }]}
                  colSpan={3}
                  count={paginationRows.length}
                  rowsPerPage={paginationRowsPerPage}
                  page={paginationPage}
                  slotProps={{
                    select: {
                      native: true,
                      slotProps: { input: { 'aria-label': 'rows per page' } },
                    },
                  }}
                  onPageChange={handlePaginationChangePage}
                  onRowsPerPageChange={handlePaginationChangeRowsPerPage}
                  ActionsComponent={TablePaginationActions}
                />
              </TableRow>
            </TableFooter>
          </Table>
        </TableContainer>
        {/* Sticky header */}
        <h2>Sticky header</h2>
        <Paper sx={{ overflow: 'hidden', width: '100%' }}>
          <TableContainer sx={{ maxHeight: 440 }}>
            <Table stickyHeader aria-label="sticky table">
              <TableHead>
                <TableRow>
                  {stickyColumns.map((column) => (
                    <TableCell
                      key={column.id}
                      align={column.align}
                      style={{ minWidth: column.minWidth }}
                    >
                      {column.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {stickyRows
                  .slice(
                    stickyPage * stickyRowsPerPage,
                    stickyPage * stickyRowsPerPage + stickyRowsPerPage,
                  )
                  .map((row) => (
                    <TableRow hover role="checkbox" tabIndex={-1} key={row.code}>
                      {stickyColumns.map((column) => {
                        const value = row[column.id]
                        return (
                          <TableCell key={column.id} align={column.align}>
                            {column.format && typeof value === 'number'
                              ? column.format(value)
                              : value}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            rowsPerPageOptions={[10, 25, 100]}
            component="div"
            count={stickyRows.length}
            rowsPerPage={stickyRowsPerPage}
            page={stickyPage}
            onPageChange={handleStickyChangePage}
            onRowsPerPageChange={handleStickyChangeRowsPerPage}
          />
        </Paper>
        {/* Column grouping */}
        <h2>Column grouping</h2>
        <Paper sx={{ width: '100%' }}>
          <TableContainer sx={{ maxHeight: 440 }}>
            <Table stickyHeader aria-label="sticky table">
              <TableHead>
                <TableRow>
                  <TableCell align="center" colSpan={2}>
                    Country
                  </TableCell>
                  <TableCell align="center" colSpan={3}>
                    Details
                  </TableCell>
                </TableRow>
                <TableRow>
                  {stickyColumns.map((column) => (
                    <TableCell
                      key={column.id}
                      align={column.align}
                      style={{ minWidth: column.minWidth, top: 57 }}
                    >
                      {column.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {stickyRows
                  .slice(
                    groupingPage * groupingRowsPerPage,
                    groupingPage * groupingRowsPerPage + groupingRowsPerPage,
                  )
                  .map((row) => (
                    <TableRow hover role="checkbox" tabIndex={-1} key={row.code}>
                      {stickyColumns.map((column) => {
                        const value = row[column.id]
                        return (
                          <TableCell key={column.id} align={column.align}>
                            {column.format && typeof value === 'number'
                              ? column.format(value)
                              : value}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            rowsPerPageOptions={[10, 25, 100]}
            component="div"
            count={stickyRows.length}
            rowsPerPage={groupingRowsPerPage}
            page={groupingPage}
            onPageChange={handleGroupingChangePage}
            onRowsPerPageChange={handleGroupingChangeRowsPerPage}
          />
        </Paper>
        {/* Collapsible table */}
        <h2>Collapsible table</h2>
        <TableContainer component={Paper}>
          <Table aria-label="collapsible table">
            <TableHead>
              <TableRow>
                <TableCell />
                <TableCell>Dessert (100g serving)</TableCell>
                <TableCell align="right">Calories</TableCell>
                <TableCell align="right">Fat&nbsp;(g)</TableCell>
                <TableCell align="right">Carbs&nbsp;(g)</TableCell>
                <TableCell align="right">Protein&nbsp;(g)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {collapsibleRows.map((row) => (
                <CollapsibleRow key={row.name} row={row} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {/* Spanning table */}
        <h2>Spanning table</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 700 }} aria-label="spanning table">
            <TableHead>
              <TableRow>
                <TableCell align="center" colSpan={3}>
                  Details
                </TableCell>
                <TableCell align="right">Price</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Desc</TableCell>
                <TableCell align="right">Qty.</TableCell>
                <TableCell align="right">Unit</TableCell>
                <TableCell align="right">Sum</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {spanningRows.map((row) => (
                <TableRow key={row.desc}>
                  <TableCell>{row.desc}</TableCell>
                  <TableCell align="right">{row.qty}</TableCell>
                  <TableCell align="right">{row.unit}</TableCell>
                  <TableCell align="right">{ccyFormat(row.price)}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell rowSpan={3} />
                <TableCell colSpan={2}>Subtotal</TableCell>
                <TableCell align="right">{ccyFormat(invoiceSubtotal)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Tax</TableCell>
                <TableCell align="right">{`${(TAX_RATE * 100).toFixed(0)} %`}</TableCell>
                <TableCell align="right">{ccyFormat(invoiceTaxes)}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell colSpan={2}>Total</TableCell>
                <TableCell align="right">{ccyFormat(invoiceTotal)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
        {/* Accessibility */}
        <h2>Accessibility (Caption)</h2>
        <TableContainer component={Paper}>
          <Table sx={{ minWidth: 650 }} aria-label="caption table">
            <caption>A basic table example with a caption</caption>
            <TableHead>
              <TableRow>
                <TableCell>Dessert (100g serving)</TableCell>
                <TableCell align="right">Calories</TableCell>
                <TableCell align="right">Fat&nbsp;(g)</TableCell>
                <TableCell align="right">Carbs&nbsp;(g)</TableCell>
                <TableCell align="right">Protein&nbsp;(g)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {basicRows.slice(0, 3).map((row) => (
                <TableRow key={row.name}>
                  <TableCell component="th" scope="row">
                    {row.name}
                  </TableCell>
                  <TableCell align="right">{row.calories}</TableCell>
                  <TableCell align="right">{row.fat}</TableCell>
                  <TableCell align="right">{row.carbs}</TableCell>
                  <TableCell align="right">{row.protein}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
    )
  },
}
